import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlace, listPlaces } from '../src/placesApi.js';

test('places API helpers call public place endpoints', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: [], meta: { count: 0 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await listPlaces({ category: 'market', interest: 'walking', type: 'restaurant', feature: 'morning', map: true, search: 'hummus', latitude: 31.78, longitude: 35.23, radius: 1500, published: true });
  await listPlaces();
  await getPlace('place-1');

  assert.equal(calls[0].path, '/api/places?category=market&interest=walking&type=restaurant&feature=morning&map=true&search=hummus&latitude=31.78&longitude=35.23&radius=1500&published=true');
  assert.equal(calls[1].path, '/api/places');
  assert.equal(calls[2].path, '/api/places/place-1');
});
