import test from 'node:test';
import assert from 'node:assert/strict';
import { getCurrentUser, loginUser, logoutUser, registerUser, updateCurrentUser } from '../src/authApi.js';

test('auth API helpers use cookie-compatible auth endpoints and JSON bodies', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { id: 'user-1', displayName: 'Nour' } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await registerUser({ displayName: 'Nour', email: 'nour@example.com', password: 'password123', sessionId: 'guest-1' });
  await loginUser({ email: 'nour@example.com', password: 'password123' });
  await getCurrentUser();
  await updateCurrentUser({ displayName: 'Nour Updated' });
  await logoutUser();

  assert.deepEqual(calls.map(call => call.path), [
    '/api/auth/register',
    '/api/auth/login',
    '/api/auth/me',
    '/api/auth/me',
    '/api/auth/logout',
  ]);
  assert.equal(calls[0].options.credentials, 'include');
  assert.equal(JSON.parse(calls[0].options.body).sessionId, 'guest-1');
  assert.equal(calls[3].options.method, 'PATCH');
  assert.equal(JSON.parse(calls[3].options.body).displayName, 'Nour Updated');
});
