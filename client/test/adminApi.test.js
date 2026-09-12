import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminPlace,
  createAdminRoute,
  deleteAdminRoute,
  deleteOrArchiveAdminPlace,
  getAdminSummary,
  getDataQualityReport,
  listAdminPlaces,
  listAdminRoutes,
  publishAdminPlace,
  updateAdminPlace,
  updateAdminRoute,
} from '../src/adminApi.js';

test('admin API helpers call expected endpoints', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: {}, meta: { count: 0 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await getAdminSummary();
  await getDataQualityReport();
  await listAdminPlaces();
  await createAdminPlace({ slug: 'new-place' });
  await updateAdminPlace('place-1', { visitMinutes: 20 });
  await publishAdminPlace('place-1', true);
  await deleteOrArchiveAdminPlace('place-1');
  await listAdminRoutes();
  await createAdminRoute({ walkingMinutes: 5 });
  await updateAdminRoute('route-1', { walkingMinutes: 6 });
  await deleteAdminRoute('route-1');

  assert.equal(calls[0].path, '/api/admin/summary');
  assert.equal(calls[1].path, '/api/admin/quality');
  assert.equal(calls[2].path, '/api/admin/places');
  assert.equal(calls[3].path, '/api/admin/places');
  assert.equal(calls[3].options.method, 'POST');
  assert.equal(calls[4].path, '/api/admin/places/place-1');
  assert.equal(calls[5].path, '/api/admin/places/place-1/publish');
  assert.equal(JSON.parse(calls[5].options.body).published, true);
  assert.equal(calls[6].options.method, 'DELETE');
  assert.equal(calls[7].path, '/api/admin/routes');
  assert.equal(calls[8].options.method, 'POST');
  assert.equal(calls[9].path, '/api/admin/routes/route-1');
  assert.equal(calls[10].options.method, 'DELETE');
});
