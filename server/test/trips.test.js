import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

const planningData = {
  places: Array.from({ length: 4 }, (_, index) => ({
    id: String(index + 1).padStart(24, '0'), slug: `history-${index + 1}`, name: { ar: 'مكان', en: `Place ${index + 1}` },
    placeType: 'attraction', category: 'landmark', interests: ['history'], visitMinutes: 20, costMinor: 0, currency: 'ILS',
    openingHours: null, accessibilityStatus: 'unknown', location: { type: 'Point', coordinates: [35.22 + index / 1000, 31.77] },
  })),
  routeEdges: [],
};
const payload = { days: 2, arrivalDate: '2026-09-22', totalBudgetMinor: 100000, currency: 'ILS', availableHoursPerDay: 4, mode: 'automatic', interests: ['history'], pace: 'balanced', preferredLanguage: 'ar', startLocation: 'Damascus Gate', sessionId: 'guest-trip' };

function repositories() {
  let journeyNumber = 100;
  let captured = null;
  return {
    journeyRepository: {
      async getPlanningData() { return planningData; },
      async createFromPlan(plan) { return { data: { id: String(journeyNumber++).padStart(24, '0'), ...plan.preferences, orderedStops: plan.orderedStops } }; },
    },
    tripRepository: {
      async createFromPlan(plan, journeys) { captured = { plan, journeys }; return { data: { id: '999999999999999999999999', journeyIds: journeys.map(item => item.data.id), sessionId: plan.preferences.sessionId } }; },
      async listForIdentity(owner) { return { data: [{ id: '999999999999999999999999', owner }], meta: { count: 1 } }; },
      async findById(id, owner) { return { data: { id, owner } }; },
    },
    captured: () => captured,
  };
}

test('trip preview and save create one reusable Journey per day for a guest', async () => {
  const repos = repositories();
  const app = createApp({ isDatabaseReady: async () => true, ...repos });
  const preview = await request(app).post('/api/trips/preview').send(payload).expect(200);
  assert.equal(preview.body.data.status, 'preview');
  assert.equal(preview.body.data.days.length, 2);
  const saved = await request(app).post('/api/trips').send(payload).expect(201);
  assert.equal(saved.body.data.journeyIds.length, 2);
  assert.equal(repos.captured().plan.preferences.sessionId, 'guest-trip');
});

test('trip list and detail enforce guest identity', async () => {
  const repos = repositories();
  const app = createApp({ isDatabaseReady: async () => true, ...repos });
  await request(app).get('/api/trips').expect(400);
  const list = await request(app).get('/api/trips?sessionId=guest-trip').expect(200);
  assert.equal(list.body.data[0].owner.sessionId, 'guest-trip');
  const detail = await request(app).get('/api/trips/999999999999999999999999?sessionId=guest-trip').expect(200);
  assert.equal(detail.body.data.owner.sessionId, 'guest-trip');
});

test('authenticated trip requests use account identity instead of submitted guest identity', async () => {
  const repos = repositories();
  const app = createApp({
    isDatabaseReady: async () => true,
    authRepository: { async getUserBySessionToken() { return { id: 'account-7', role: 'user' }; } },
    ...repos,
  });
  await request(app).post('/api/trips').set('Cookie', 'qudspath_session=valid').send(payload).expect(201);
  assert.equal(repos.captured().plan.preferences.userId, 'account-7');
  assert.equal(repos.captured().plan.preferences.sessionId, null);
});
