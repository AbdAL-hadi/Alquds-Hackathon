import test from 'node:test';
import assert from 'node:assert/strict';
import { getPassport, getPassportChallenges, recalculatePassport } from '../src/passportApi.js';

test('passport API helpers call passport endpoints', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { stamps: [], challenges: [] } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await getPassport({ sessionId: 'local-demo-session' });
  await getPassportChallenges();
  await recalculatePassport({ sessionId: 'local-demo-session' });

  assert.equal(calls[0].path, '/api/passport?sessionId=local-demo-session');
  assert.equal(calls[1].path, '/api/passport/challenges');
  assert.equal(calls[2].path, '/api/passport/recalculate');
  assert.equal(calls[2].options.method, 'POST');
  assert.equal(JSON.parse(calls[2].options.body).sessionId, 'local-demo-session');
});
