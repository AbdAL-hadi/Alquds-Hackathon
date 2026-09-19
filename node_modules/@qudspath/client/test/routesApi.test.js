import test from 'node:test';
import assert from 'node:assert/strict';
import { getWalkingDirections } from '../src/services/routesApi.js';

test('routes API helper posts walking directions requests', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { profile: 'foot-walking', distanceMeters: 420 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await getWalkingDirections({
    start: { longitude: 35.23, latitude: 31.78 },
    end: { longitude: 35.231, latitude: 31.781 },
  });
  assert.equal(response.data.distanceMeters, 420);
  assert.equal(calls[0].path, '/api/routes/directions');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(JSON.parse(calls[0].options.body).profile, 'foot-walking');
});
