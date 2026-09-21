import test from 'node:test';
import assert from 'node:assert/strict';
import { getTrip, listTrips, previewTrip, saveTrip } from '../src/tripApi.js';

test('trip API helpers preserve guest identity for create, list, and detail', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { id: 'trip-1' }, meta: { count: 1 } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const options = { sessionId: 'trip-guest' };
  await previewTrip({ days: 3 }, options);
  await saveTrip({ days: 3 }, options);
  await listTrips(options);
  await getTrip('trip-1', options);
  assert.equal(JSON.parse(calls[0].options.body).sessionId, 'trip-guest');
  assert.equal(JSON.parse(calls[1].options.body).sessionId, 'trip-guest');
  assert.equal(calls[2].path, '/api/trips?sessionId=trip-guest');
  assert.equal(calls[3].path, '/api/trips/trip-1?sessionId=trip-guest');
});

test('authenticated trip API helpers rely on the session cookie', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { id: 'trip-1' } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  await saveTrip({ days: 2 }, { authenticated: true });
  await listTrips({ authenticated: true });
  assert.equal(JSON.parse(calls[0].options.body).sessionId, undefined);
  assert.equal(calls[1].path, '/api/trips');
});
