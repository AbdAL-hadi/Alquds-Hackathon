import test from 'node:test';
import assert from 'node:assert/strict';
import { clearPlaceDetailsCache, loadPlaceDetails } from '../src/services/placeDetails.js';

test('place details requests are cached and deduplicated by place id', async t => {
  clearPlaceDetailsCache();
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ data: { id: 'place-1', name: { ar: 'Place' }, sources: [] } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    clearPlaceDetailsCache();
  });

  const [first, second] = await Promise.all([loadPlaceDetails('place-1'), loadPlaceDetails('place-1')]);
  assert.equal(calls, 1);
  assert.equal(first.id, second.id);
  await loadPlaceDetails('place-1');
  assert.equal(calls, 1);
});

test('failed place details requests are removed so retry can issue a new request', async t => {
  clearPlaceDetailsCache();
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) throw new Error('network failure');
    return new Response(JSON.stringify({ data: { id: 'place-2', name: { ar: 'Place' }, sources: [] } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    clearPlaceDetailsCache();
  });

  await assert.rejects(loadPlaceDetails('place-2'));
  const result = await loadPlaceDetails('place-2');
  assert.equal(result.id, 'place-2');
  assert.equal(calls, 2);
});
