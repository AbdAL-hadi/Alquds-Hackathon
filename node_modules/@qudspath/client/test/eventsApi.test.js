import test from 'node:test';
import assert from 'node:assert/strict';
import {
  archiveAdminEvent, attendEvent, cancelAdminEvent, cancelEventAttendance, createAdminEvent, deleteAdminEvent,
  getEvent, listAdminEvents, listEvents, publishAdminEvent, updateAdminEvent,
} from '../src/eventsApi.js';

test('event API helpers use the public and admin event endpoints', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: {}, meta: { total: 0 } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  await listEvents({ category: 'food', date: 'upcoming', page: 2 });
  await getEvent('event-1');
  await attendEvent('event-1');
  await cancelEventAttendance('event-1');
  await listAdminEvents({ status: 'draft' });
  await createAdminEvent({ titleAr: 'فعالية' });
  await updateAdminEvent('event-1', { titleAr: 'محدثة' });
  await publishAdminEvent('event-1');
  await cancelAdminEvent('event-1');
  await archiveAdminEvent('event-1');
  await deleteAdminEvent('event-1');
  assert.equal(calls[0].path, '/api/events?category=food&date=upcoming&page=2');
  assert.equal(calls[1].path, '/api/events/event-1');
  assert.equal(calls[2].options.method, 'POST');
  assert.equal(calls[3].options.method, 'DELETE');
  assert.equal(calls[4].path, '/api/admin/events?status=draft');
  assert.equal(calls[5].options.method, 'POST');
  assert.equal(calls[6].options.method, 'PATCH');
  assert.equal(calls[7].path, '/api/admin/events/event-1/publish');
  assert.equal(calls[8].path, '/api/admin/events/event-1/cancel');
  assert.equal(calls[9].path, '/api/admin/events/event-1/archive');
  assert.equal(calls[10].options.method, 'DELETE');
});

test('community and guide API helpers use public and admin endpoints', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const api = await import('../src/eventsApi.js');
  await api.listCommunities({ category: 'food' });
  await api.getCommunity('community-1');
  await api.listCommunityEvents('community-1', { page: 2 });
  await api.getCommunityGuide('community-1');
  await api.listGuides({ q: 'heritage' });
  await api.getGuide('guide-1');
  await api.listAdminCommunities();
  await api.listAdminGuides({ communityId: 'community-1' });
  assert.equal(calls[0].path, '/api/communities?category=food');
  assert.equal(calls[1].path, '/api/communities/community-1');
  assert.equal(calls[2].path, '/api/communities/community-1/events?page=2');
  assert.equal(calls[3].path, '/api/communities/community-1/guide');
  assert.equal(calls[4].path, '/api/guides?q=heritage');
  assert.equal(calls[5].path, '/api/guides/guide-1');
  assert.equal(calls[6].path, '/api/admin/communities');
  assert.equal(calls[7].path, '/api/admin/guides?communityId=community-1');
});
