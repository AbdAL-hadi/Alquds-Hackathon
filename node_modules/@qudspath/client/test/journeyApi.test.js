import test from 'node:test';
import assert from 'node:assert/strict';
import {
  archiveJourney,
  addJourneyStop,
  completeJourney,
  getJourney,
  getJourneyGuide,
  listJourneys,
  markStopVisited,
  previewJourney,
  rebuildJourney,
  saveJourney,
  skipStop,
  startJourney,
  updateJourneyProgress,
  updateJourneyStatus,
} from '../src/journeyApi.js';

test('journey API helpers call creation and management endpoints with JSON bodies', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { id: 'journey-1', status: path.endsWith('/preview') ? 'preview' : 'planned' }, meta: { count: 1 } }), {
      status: path.includes('/fail') ? 500 : path.endsWith('/journeys') && options.method === 'POST' ? 201 : 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  assert.equal((await previewJourney({ interests: ['walking'] })).data.status, 'preview');
  assert.equal((await saveJourney({ interests: ['walking'] })).data.status, 'planned');
  assert.equal((await listJourneys({ sessionId: 'local-demo-session' })).meta.count, 1);
  assert.equal((await getJourney('journey-1')).data.id, 'journey-1');
  assert.equal((await updateJourneyStatus('journey-1', 'active')).data.status, 'planned');
  assert.equal((await archiveJourney('journey-1')).data.status, 'planned');
  assert.equal((await startJourney('journey-1')).data.status, 'planned');
  assert.equal((await getJourneyGuide('journey-1')).data.id, 'journey-1');
  assert.equal((await updateJourneyProgress('journey-1', { currentStopIndex: 1 })).data.status, 'planned');
  assert.equal((await markStopVisited('journey-1', 'stop-1')).data.status, 'planned');
  assert.equal((await skipStop('journey-1', 'stop-2')).data.status, 'planned');
  assert.equal((await completeJourney('journey-1')).data.status, 'planned');
  assert.equal((await rebuildJourney('journey-1')).data.status, 'planned');
  assert.equal(calls[0].path, '/api/journeys/preview');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(JSON.parse(calls[0].options.body).interests[0], 'walking');
  assert.equal(calls[1].path, '/api/journeys');
  assert.equal(calls[2].path, '/api/journeys?sessionId=local-demo-session');
  assert.equal(calls[3].path, '/api/journeys/journey-1?sessionId=local-demo-session');
  assert.equal(calls[4].path, '/api/journeys/journey-1/status?sessionId=local-demo-session');
  assert.equal(calls[4].options.method, 'PATCH');
  assert.equal(JSON.parse(calls[4].options.body).status, 'active');
  assert.equal(JSON.parse(calls[5].options.body).status, 'archived');
  assert.equal(calls[6].path, '/api/journeys/journey-1/start?sessionId=local-demo-session');
  assert.equal(calls[7].path, '/api/journeys/journey-1/guide?sessionId=local-demo-session');
  assert.equal(calls[8].path, '/api/journeys/journey-1/progress?sessionId=local-demo-session');
  assert.equal(JSON.parse(calls[8].options.body).currentStopIndex, 1);
  assert.equal(calls[9].path, '/api/journeys/journey-1/stops/stop-1/visit?sessionId=local-demo-session');
  assert.equal(calls[10].path, '/api/journeys/journey-1/stops/stop-2/skip?sessionId=local-demo-session');
  assert.equal(calls[11].path, '/api/journeys/journey-1/complete?sessionId=local-demo-session');
  assert.equal(calls[12].path, '/api/journeys/journey-1/rebuild?sessionId=local-demo-session');
  assert.equal(calls[12].options.method, 'POST');
});

test('journey API helpers can rely on authenticated session without userId query strings', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { id: 'journey-1', status: 'planned' }, meta: { count: 1 } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await listJourneys({ authenticated: true });
  await getJourney('journey-1', { authenticated: true });
  await archiveJourney('journey-1', { authenticated: true });

  assert.equal(calls[0].path, '/api/journeys');
  assert.equal(calls[1].path, '/api/journeys/journey-1');
  assert.equal(calls[2].path, '/api/journeys/journey-1/status');
});

test('addJourneyStop posts the real place id to the journey stops endpoint', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ journey: { id: 'journey-1' }, added: true, alreadyAdded: false }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const response = await addJourneyStop('journey-1', '507f1f77bcf86cd799439011', { sessionId: 'local-demo-session' });
  assert.equal(response.added, true);
  assert.equal(calls[0].path, '/api/journeys/journey-1/stops?sessionId=local-demo-session');
  assert.equal(calls[0].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].options.body), { placeId: '507f1f77bcf86cd799439011' });
});
