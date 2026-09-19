import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { analyzeFairPriceImage, validateFairPriceImage } from '../src/fairPriceApi.js';

const activeSource = await readFile(new URL('../src/ActiveJourney.jsx', import.meta.url), 'utf8');
const chooserSource = await readFile(new URL('../src/VisionChoiceSheet.jsx', import.meta.url), 'utf8');
const scannerSource = await readFile(new URL('../src/FairPriceScanner.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('AI Vision offers separate heritage and fair-price journeys without removing Heritage Guide', () => {
  assert.match(activeSource, /import LandmarkScanner from ['"]\.\/LandmarkScanner\.jsx['"]/);
  assert.match(activeSource, /import FairPriceScanner from ['"]\.\/FairPriceScanner\.jsx['"]/);
  assert.match(activeSource, /import VisionChoiceSheet from ['"]\.\/VisionChoiceSheet\.jsx['"]/);
  assert.match(chooserSource, /Explore Heritage/);
  assert.match(chooserSource, /Check Fair Price/);
  assert.match(activeSource, /scannerMode === 'heritage'/);
  assert.match(activeSource, /scannerMode === 'fair-price'/);
});

test('fair-price scanner has secure capture, loading, result, error, and cleanup states', () => {
  assert.match(scannerSource, /CAPTURE: 'capture'/);
  assert.match(scannerSource, /ANALYZING: 'analyzing'/);
  assert.match(scannerSource, /RESULT: 'result'/);
  assert.match(scannerSource, /ERROR: 'error'/);
  assert.match(scannerSource, /accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(scannerSource, /capture="environment"/);
  assert.match(scannerSource, /AbortController/);
  assert.match(scannerSource, /URL\.revokeObjectURL/);
  assert.match(scannerSource, /Typical Price/);
  assert.match(scannerSource, /فحص السعر العادل/);
  assert.doesNotMatch(scannerSource, /localStorage|sessionStorage|alert\(/);
});

test('fair-price client posts image FormData to the dedicated endpoint without a manual boundary', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ success: true, recognition: {}, pricing: null }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const image = new File([new Uint8Array([1, 2, 3])], 'product.png', { type: 'image/png' });
  await analyzeFairPriceImage({ image });
  assert.equal(calls[0].path, '/api/vision/fair-price');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.body instanceof FormData, true);
  assert.equal(calls[0].options.headers?.['Content-Type'], undefined);
});

test('fair-price image validation and styles use the shared safe mobile scanner treatment', () => {
  assert.equal(validateFairPriceImage(new File([new Uint8Array(10)], 'product.webp', { type: 'image/webp' })), '');
  assert.match(validateFairPriceImage(null), /Choose/);
  assert.match(validateFairPriceImage(new File([new Uint8Array(10)], 'product.gif', { type: 'image/gif' })), /JPEG/);
  assert.match(styles, /\.vision-choice\s*\{/);
  assert.match(styles, /\.fair-price-card\s*\{/);
});
