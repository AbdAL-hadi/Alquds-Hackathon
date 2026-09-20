import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceGuideSessionToNextStop,
  cancelGuideSession,
  createGuideSession,
  endGuideSession,
  getGuideSession,
  getGuideSessions,
  getMyGuidedSessions,
  getParticipantGuideSession,
  getPublicGuideSession,
  getPublicGuideSessions,
  joinGuideSession,
  joinPublicGuideSession,
  previewGuideSessionByCode,
  startGuideSession,
  updateGuideSession,
} from '../src/guideSessionsApi.js';

test('guide session API helpers call lifecycle endpoints', async t => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (path, options = {}) => {
    calls.push({ path, options });
    return new Response(JSON.stringify({ data: { id: 'session-1' } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  await createGuideSession({ guideRouteId: 'route-1' });
  await getGuideSessions({ status: 'live', visibility: 'private' });
  await getGuideSession('session-1');
  await getPublicGuideSessions({ status: 'scheduled', language: 'en' });
  await getPublicGuideSession('session-1');
  await updateGuideSession('session-1', { maxParticipants: 12 });
  await startGuideSession('session-1');
  await advanceGuideSessionToNextStop('session-1');
  await endGuideSession('session-1');
  await cancelGuideSession('session-1');
  await previewGuideSessionByCode(' abc123 ');
  await joinGuideSession('ABC123');
  await joinPublicGuideSession('session-1');
  await getMyGuidedSessions({ status: 'live' });
  await getParticipantGuideSession('session-1');

  assert.equal(calls[0].path, '/api/guide-sessions');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[1].path, '/api/guide-sessions?status=live&visibility=private');
  assert.equal(calls[2].path, '/api/guide-sessions/session-1');
  assert.equal(calls[3].path, '/api/guide-sessions/public?status=scheduled&language=en');
  assert.equal(calls[4].path, '/api/guide-sessions/public/session-1');
  assert.equal(calls[5].path, '/api/guide-sessions/session-1');
  assert.equal(calls[5].options.method, 'PATCH');
  assert.equal(calls[6].path, '/api/guide-sessions/session-1/start');
  assert.equal(calls[7].path, '/api/guide-sessions/session-1/next-stop');
  assert.equal(calls[7].options.method, 'POST');
  assert.equal(calls[8].path, '/api/guide-sessions/session-1/end');
  assert.equal(calls[9].path, '/api/guide-sessions/session-1/cancel');
  assert.equal(calls[10].path, '/api/guide-sessions/join-preview/%20abc123%20');
  assert.equal(calls[11].path, '/api/guide-sessions/join');
  assert.equal(calls[11].options.method, 'POST');
  assert.equal(JSON.parse(calls[11].options.body).joinCode, 'ABC123');
  assert.equal(calls[12].path, '/api/guide-sessions/session-1/join-public');
  assert.equal(calls[12].options.method, 'POST');
  assert.equal(calls[13].path, '/api/guide-sessions/my-sessions?status=live');
  assert.equal(calls[14].path, '/api/guide-sessions/participant/session-1');
  assert(calls.every(call => call.options.credentials === 'include'));
});
