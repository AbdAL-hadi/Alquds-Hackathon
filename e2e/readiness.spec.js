import { test, expect } from '@playwright/test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createDatabase } from '../server/src/db.js';
import { createApp } from '../server/src/app.js';

test('mobile UI → Vite proxy → Express → live MongoDB; outage and retry', async ({ page }) => {
  const mongo = await MongoMemoryServer.create();
  const database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 500, mongoRetryMs: 300 });
  let server;
  try {
    await database.start();
    const app = createApp({ isDatabaseReady: () => database.isReady() });
    server = await new Promise((resolve, reject) => {
      const listener = app.listen(3001, '127.0.0.1', () => resolve(listener));
      listener.once('error', reject);
    });
    await page.goto('/');
    await expect(page.getByText('الاتصال جاهز. أساس رحلتنا يعمل بنجاح.')).toBeVisible();
    expect(await page.locator('html').getAttribute('dir')).toBe('rtl');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: 'test-results/mobile-ready.png', fullPage: true });

    await mongo.stop({ doCleanup: false });
    await page.getByRole('button', { name: 'إعادة المحاولة' }).click();
    await expect(page.getByText('الخادم يعمل، لكن قاعدة البيانات غير متاحة الآن.', { exact: false })).toBeVisible();
    await mongo.start(true);
    await expect.poll(() => database.isReady(), { timeout: 15000 }).toBe(true);
    await page.getByRole('button', { name: 'إعادة المحاولة' }).click();
    await expect(page.getByText('الاتصال جاهز. أساس رحلتنا يعمل بنجاح.')).toBeVisible();

    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    server = null;
    await page.getByRole('button', { name: 'إعادة المحاولة' }).click();
    await expect(page.getByText('تعذّر الاتصال', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'إعادة المحاولة' })).toBeEnabled();
    await page.screenshot({ path: 'test-results/mobile-server-down.png', fullPage: true });
  } finally {
    if (server) { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
    await database.stop();
    await mongo.stop();
  }
});

test('slow API shows loading then timeout and allows retry (simulated response)', async ({ page }) => {
  await page.route('**/api/health', () => {});
  await page.goto('/');
  await expect(page.getByText('جارٍ التحقق من الاتصال الفعلي…')).toBeVisible();
  await expect(page.getByRole('button', { name: 'جارٍ التحقق…' })).toBeDisabled();
  await expect(page.getByText('انتهت مهلة الاتصال بالخادم. تحقق من تشغيله ثم أعد المحاولة.')).toBeVisible({ timeout: 16000 });
  await expect(page.getByRole('button', { name: 'إعادة المحاولة' })).toBeEnabled();
});
