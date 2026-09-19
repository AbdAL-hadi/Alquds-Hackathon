import test from 'node:test';
import assert from 'node:assert/strict';
import { archiveGuideRoute, createGuideRoute, deleteGuideRoute, getGuideRoute, getGuideRoutes, previewGuideRoute, publishGuideRoute, updateGuideRoute } from '../src/guideRoutesApi.js';

test('guide route API helpers call dashboard endpoints', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: [{ id: 'route-1' }], meta: { count: 1 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  assert.equal((await getGuideRoutes()).data[0].id, 'route-1');
  await getGuideRoute('route-1');
  await createGuideRoute({ title: 'Route' });
  await updateGuideRoute('route-1', { title: 'Updated' });
  await previewGuideRoute('route-1');
  await publishGuideRoute('route-1');
  await deleteGuideRoute('route-1');
  await archiveGuideRoute('route-2');

  assert.equal(calls[0].path, '/api/guide-routes');
  assert.equal(calls[0].options.credentials, 'include');
  assert.equal(calls[1].path, '/api/guide-routes/route-1');
  assert.equal(calls[2].path, '/api/guide-routes');
  assert.equal(calls[2].options.method, 'POST');
  assert.equal(calls[3].path, '/api/guide-routes/route-1');
  assert.equal(calls[3].options.method, 'PATCH');
  assert.equal(calls[4].path, '/api/guide-routes/route-1/preview');
  assert.equal(calls[4].options.method, 'POST');
  assert.equal(calls[5].path, '/api/guide-routes/route-1/publish');
  assert.equal(calls[5].options.method, 'POST');
  assert.equal(calls[6].path, '/api/guide-routes/route-1');
  assert.equal(calls[6].options.method, 'DELETE');
  assert.equal(calls[7].path, '/api/guide-routes/route-2/archive');
  assert.equal(calls[7].options.method, 'POST');
});
