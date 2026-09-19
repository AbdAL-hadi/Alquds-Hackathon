import test from 'node:test';
import assert from 'node:assert/strict';

test('guest session id is browser-local instead of the legacy shared id', async t => {
  const values = new Map();
  const originalStorage = globalThis.localStorage;
  const originalCrypto = globalThis.crypto;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) || null,
      setItem: (key, value) => values.set(key, value),
    },
  });
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { randomUUID: () => '11111111-2222-4333-8444-555555555555' },
  });
  t.after(() => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: originalStorage });
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: originalCrypto });
  });

  const { GUEST_SESSION_ID } = await import(`../src/session.js?unique=${Date.now()}`);

  assert.equal(GUEST_SESSION_ID, 'guest-11111111-2222-4333-8444-555555555555');
  assert.notEqual(GUEST_SESSION_ID, 'local-demo-session');
  assert.equal(values.get('qudspath:guest-session-id'), GUEST_SESSION_ID);
});
