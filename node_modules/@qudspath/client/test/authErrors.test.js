import test from 'node:test';
import assert from 'node:assert/strict';
import { getAuthErrorMessage } from '../src/authErrors.js';

test('auth errors expose a useful Arabic message for known API failures', () => {
  assert.match(getAuthErrorMessage({ status: 503, code: 'DATABASE_UNAVAILABLE' }, 'register'), /قاعدة البيانات/);
  assert.match(getAuthErrorMessage({ status: 409, code: 'EMAIL_ALREADY_REGISTERED' }, 'register'), /مسجل مسبقًا/);
  assert.match(getAuthErrorMessage({ status: 400, code: 'INVALID_AUTH_INPUT' }, 'register'), /8 أحرف/);
});

test('auth error fallback remains mode-specific and does not decode twice', () => {
  const escaped = String.raw`\\u0627\\u0644`;
  assert.equal(getAuthErrorMessage({ status: 500, code: escaped }, 'login'), 'تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.');
  assert.equal(getAuthErrorMessage({ status: 500, code: escaped }, 'register'), 'تعذر إنشاء الحساب. تحقق من البيانات وحاول مرة أخرى.');
});
