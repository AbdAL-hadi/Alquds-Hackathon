import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

const preferences = {
  selectedDate: '2026-09-12',
  startLocation: 'Damascus Gate',
  availableHours: 2,
  budgetMinor: 1000,
  preferredLanguage: 'ar',
  interests: ['walking'],
  accessibilityRequirements: [],
  pace: 'balanced',
  sessionId: 'test-session',
};

const planningData = {
  places: [
    { id: '000000000000000000000001', slug: 'a-gate', name: { ar: 'A', en: 'A' }, category: 'landmark', interests: ['walking'], visitMinutes: 20, costMinor: 0, openingHours: null, accessibilityStatus: 'verified_accessible' },
    { id: '000000000000000000000002', slug: 'b-market', name: { ar: 'B', en: 'B' }, category: 'market', interests: ['walking'], visitMinutes: 20, costMinor: 0, openingHours: null, accessibilityStatus: 'verified_accessible' },
  ],
  routeEdges: [{ fromPlaceId: '000000000000000000000001', toPlaceId: '000000000000000000000002', walkMinutes: 5 }],
};

function repository() {
  const saved = new Map();
  function guide(data) {
    const progress = data.progress || { currentStopIndex: 0, visitedStops: [], skippedStops: [], startedAt: null, completedAt: null, lastActionAt: null };
    const currentStop = data.orderedStops[progress.currentStopIndex] || null;
    const completedCount = new Set([...(progress.visitedStops || []), ...(progress.skippedStops || [])]).size;
    return {
      data: {
        journey: {
          id: data.id,
          title: `${data.orderedStops[0].name.en} journey`,
          status: data.status,
          totalStops: data.orderedStops.length,
          visitedCount: progress.visitedStops?.length || 0,
          skippedCount: progress.skippedStops?.length || 0,
          progressPercentage: data.orderedStops.length ? Math.round((completedCount / data.orderedStops.length) * 100) : 0,
          estimatedRemainingDurationMinutes: data.estimatedTotalDurationMinutes,
          progress,
        },
        currentStop: currentStop ? { ...currentStop, guideContent: { shortDescription: 'Guide text', storyText: 'Story text', localTips: [], warnings: [] } } : null,
        nextStop: data.orderedStops[progress.currentStopIndex + 1] || null,
        previousStops: [],
        warnings: data.warnings,
        accessibilityNotes: [],
      },
    };
  }
  return {
    async getPlanningData() { return planningData; },
    async createFromPlan(plan) {
      const data = {
        id: '111111111111111111111111',
        ...plan.preferences,
        selectedPlaces: plan.selectedPlaces,
        orderedStops: plan.orderedStops,
        estimatedTotalDurationMinutes: plan.estimatedTotalDurationMinutes,
        estimatedWalkingTravelMinutes: plan.estimatedWalkingTravelMinutes,
        estimatedCostMinor: plan.estimatedCostMinor,
        warnings: plan.warnings,
        unmetPreferences: plan.unmetPreferences,
        estimatesAreApproximate: plan.estimatesAreApproximate,
        status: 'planned',
        progress: { currentStopIndex: 0, visitedStops: [], skippedStops: [], startedAt: null, completedAt: null, lastActionAt: null },
        createdAt: new Date('2026-09-12T00:00:00.000Z'),
        updatedAt: new Date('2026-09-12T00:00:00.000Z'),
      };
      saved.set(data.id, data);
      return { data };
    },
    async findById(id) { return saved.has(id) ? { data: saved.get(id) } : null; },
    async replaceEmptyJourneyPlan(id, plan) {
      if (!saved.has(id)) return { error: 'NOT_FOUND' };
      const current = saved.get(id);
      if (current.status === 'archived') return { error: 'ARCHIVED' };
      if (current.status === 'completed') return { error: 'COMPLETED' };
      if (current.orderedStops.length) return { error: 'NOT_EMPTY' };
      const data = {
        ...current,
        ...plan.preferences,
        selectedPlaces: plan.selectedPlaces,
        orderedStops: plan.orderedStops,
        estimatedTotalDurationMinutes: plan.estimatedTotalDurationMinutes,
        estimatedWalkingTravelMinutes: plan.estimatedWalkingTravelMinutes,
        estimatedCostMinor: plan.estimatedCostMinor,
        geometry: plan.geometry,
        routeSource: plan.routeSource,
        warnings: plan.warnings,
        unmetPreferences: plan.unmetPreferences,
        estimatesAreApproximate: plan.estimatesAreApproximate,
        revision: (current.revision || 1) + 1,
        progress: { currentStopIndex: 0, visitedStops: [], skippedStops: [], startedAt: null, completedAt: null, lastActionAt: null },
      };
      saved.set(id, data);
      return { data };
    },
    clearStops(id) {
      const current = saved.get(id);
      saved.set(id, { ...current, selectedPlaces: [], orderedStops: [], estimatedTotalDurationMinutes: 0, estimatedWalkingTravelMinutes: 0 });
    },
    async listForIdentity({ userId, sessionId }) {
      const rows = [...saved.values()].filter(item => (userId ? item.userId === userId : item.sessionId === sessionId));
      const data = rows.map(item => ({
        id: item.id,
        title: `${item.orderedStops[0].name.en} journey`,
        status: item.status,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        estimatedTotalDurationMinutes: item.estimatedTotalDurationMinutes,
        estimatedCostMinor: item.estimatedCostMinor,
        currency: item.currency,
        stopsCount: item.orderedStops.length,
        warningsCount: item.warnings.length,
      }));
      return { data, meta: { count: data.length } };
    },
    async updateStatus(id, status) {
      if (!saved.has(id)) return null;
      const data = { ...saved.get(id), status, updatedAt: new Date('2026-09-12T01:00:00.000Z') };
      saved.set(id, data);
      return { data };
    },
    async startJourney(id) {
      if (!saved.has(id)) return { error: 'NOT_FOUND' };
      const data = saved.get(id);
      if (data.status === 'archived') return { error: 'ARCHIVED' };
      data.status = 'active';
      data.progress = { ...data.progress, startedAt: new Date('2026-09-12T01:00:00.000Z'), lastActionAt: new Date('2026-09-12T01:00:00.000Z') };
      saved.set(id, data);
      return guide(data);
    },
    async getGuide(id) {
      return saved.has(id) ? guide(saved.get(id)) : { error: 'NOT_FOUND' };
    },
    async updateProgress(id, payload) {
      if (!saved.has(id)) return { error: 'NOT_FOUND' };
      const data = saved.get(id);
      if (data.status === 'archived') return { error: 'ARCHIVED' };
      if (!Number.isInteger(payload.currentStopIndex) || payload.currentStopIndex < 0 || payload.currentStopIndex >= data.orderedStops.length) return { error: 'INVALID_PROGRESS' };
      data.progress = { ...data.progress, currentStopIndex: payload.currentStopIndex, lastActionAt: new Date('2026-09-12T01:05:00.000Z') };
      saved.set(id, data);
      return guide(data);
    },
    async markStop(id, stopId, action) {
      if (!saved.has(id)) return { error: 'NOT_FOUND' };
      const data = saved.get(id);
      if (data.status === 'archived') return { error: 'ARCHIVED' };
      const stopIndex = data.orderedStops.findIndex(stop => stop.placeId === stopId);
      if (stopIndex === -1) return { error: 'STOP_NOT_FOUND' };
      const key = action === 'visited' ? 'visitedStops' : 'skippedStops';
      data.progress[key] = [...new Set([...data.progress[key], stopId])];
      data.progress.currentStopIndex = Math.min(stopIndex + 1, data.orderedStops.length - 1);
      data.status = 'active';
      saved.set(id, data);
      return guide(data);
    },
    async completeJourney(id) {
      if (!saved.has(id)) return { error: 'NOT_FOUND' };
      const data = saved.get(id);
      if (data.status === 'archived') return { error: 'ARCHIVED' };
      data.status = 'completed';
      data.progress.completedAt = new Date('2026-09-12T02:00:00.000Z');
      saved.set(id, data);
      return guide(data);
    },
  };
}

test('journey endpoints return 503 when database is unavailable', async () => {
  const app = createApp({ isDatabaseReady: async () => false, journeyRepository: repository() });
  await request(app).post('/api/journeys/preview').send(preferences).expect(503, {
    error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable' },
  });
});

test('POST /api/journeys/preview validates and returns an unsaved preview', async () => {
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repository() });
  await request(app).post('/api/journeys/preview').send({ ...preferences, availableHours: -1 }).expect(400);
  const response = await request(app).post('/api/journeys/preview').send(preferences).expect(200);
  assert.equal(response.body.data.status, 'preview');
  assert.deepEqual(response.body.data.orderedStops.map(stop => stop.slug), ['a-gate', 'b-market']);
  assert.equal(response.body.data.recommendationSource, 'rules');
});

test('curated journey slugs resolve to the exact available places for a map-ready route', async () => {
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repository() });
  const response = await request(app).post('/api/journeys/preview').send({
    ...preferences,
    curatedPlaceSlugs: ['b-market', 'a-gate'],
  }).expect(200);
  assert.deepEqual(response.body.data.orderedStops.map(stop => stop.slug).sort(), ['a-gate', 'b-market']);
  assert.equal(response.body.data.orderedStops.length, 2);
});

test('AI recommendations can only rank deterministic candidates and invalid output falls back to rules', async () => {
  const aiApp = createApp({
    isDatabaseReady: async () => true,
    journeyRepository: repository(),
    aiRecommendationService: {
      async rankCandidates() {
        return {
          source: 'ai',
          result: { placeIds: [planningData.places[1].id, planningData.places[1].id], reason: 'Market first', warnings: [] },
          warnings: [],
        };
      },
    },
  });
  const ranked = await request(aiApp).post('/api/journeys/preview').send(preferences).expect(200);
  assert.equal(ranked.body.data.recommendationSource, 'ai');
  assert.deepEqual(ranked.body.data.orderedStops.map(stop => stop.placeId), [planningData.places[1].id]);

  const invalidApp = createApp({
    isDatabaseReady: async () => true,
    journeyRepository: repository(),
    aiRecommendationService: {
      async rankCandidates() {
        return { source: 'ai', result: { placeIds: ['000000000000000000000099'] }, warnings: [] };
      },
    },
  });
  const fallback = await request(invalidApp).post('/api/journeys/preview').send(preferences).expect(200);
  assert.equal(fallback.body.data.recommendationSource, 'rules');
  assert.deepEqual(fallback.body.data.orderedStops.map(stop => stop.slug), ['a-gate', 'b-market']);
  assert(fallback.body.data.recommendationWarnings.some(warning => /AI unavailable/i.test(warning)));
});

test('journey preview falls back to static estimates when live routing is unavailable', async () => {
  const app = createApp({
    isDatabaseReady: async () => true,
    journeyRepository: {
      async getPlanningData() {
        return {
          places: planningData.places.map((place, index) => ({
            ...place,
            location: { type: 'Point', coordinates: [35.23 + (index * 0.001), 31.78 + (index * 0.001)] },
          })),
          routeEdges: planningData.routeEdges,
        };
      },
    },
    routeService: {
      async getDirections() {
        throw new Error('provider unavailable');
      },
    },
  });
  const response = await request(app).post('/api/journeys/preview').send({
    ...preferences,
    startCoordinates: { longitude: 35.23028, latitude: 31.78153 },
  }).expect(200);
  assert.equal(response.body.data.estimatesAreApproximate, true);
  assert.equal(response.body.data.routeSource, 'static-estimate');
  assert(response.body.data.warnings.includes('Live route unavailable; showing an estimated route.'));
});

test('POST /api/journeys saves and GET /api/journeys/:id reads a saved journey', async () => {
  const repo = repository();
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repo });
  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  assert.equal(created.body.data.status, 'planned');
  const read = await request(app).get(`/api/journeys/${created.body.data.id}`).expect(200);
  assert.equal(read.body.data.id, created.body.data.id);
  const listed = await request(app).get('/api/journeys?sessionId=test-session').expect(200);
  assert.equal(listed.body.meta.count, 1);
  assert.equal(listed.body.data[0].stopsCount, 2);
  assert.equal('orderedStops' in listed.body.data[0], false);
});

test('POST /api/journeys/:id/rebuild persists a new plan for an owned empty journey', async () => {
  const repo = repository();
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repo });
  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  repo.clearStops(created.body.data.id);
  const rebuilt = await request(app).post(`/api/journeys/${created.body.data.id}/rebuild`).expect(200);
  assert.equal(rebuilt.body.data.orderedStops.length, 2);
  assert.equal(rebuilt.body.data.revision, 2);
  await request(app).post(`/api/journeys/${created.body.data.id}/rebuild`).expect(409, {
    error: { code: 'JOURNEY_NOT_EMPTY', message: 'Only an empty journey can be rebuilt' },
  });
});

test('POST /api/journeys/:id/stops validates a real place id and returns the canonical add result', async () => {
  const calls = [];
  const placeId = '000000000000000000000002';
  const app = createApp({
    isDatabaseReady: async () => true,
    journeyRepository: {
      async addPlaceToJourney(...args) {
        calls.push(args);
        return { journey: { id: 'journey-1', orderedStops: [{ placeId }] }, added: true, alreadyAdded: false };
      },
    },
  });
  const response = await request(app).post('/api/journeys/111111111111111111111111/stops').send({ placeId }).expect(200);
  assert.equal(response.body.journey.orderedStops[0].placeId, placeId);
  assert.equal(response.body.added, true);
  assert.equal(calls[0][0], '111111111111111111111111');
  assert.equal(calls[0][1], placeId);
  await request(app).post('/api/journeys/111111111111111111111111/stops').send({ placeId: 'via-dolorosa-jerusalem' }).expect(400, {
    error: { code: 'INVALID_PLACE_ID', message: 'A real place id is required' },
  });
});

test('GET /api/journeys lists journeys by userId and sessionId', async () => {
  const repo = repository();
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repo });
  await request(app).post('/api/journeys').send({ ...preferences, userId: 'user-1' }).expect(201);
  const byUser = await request(app).get('/api/journeys?userId=user-1').expect(200);
  assert.equal(byUser.body.meta.count, 1);
  assert.equal(byUser.body.data[0].status, 'planned');
  const bySession = await request(app).get('/api/journeys?sessionId=test-session').expect(200);
  assert.equal(bySession.body.meta.count, 1);
  await request(app).get('/api/journeys?sessionId=').expect(400, {
    error: { code: 'INVALID_JOURNEY_QUERY', message: 'Invalid userId or sessionId query' },
  });
});

test('PATCH /api/journeys/:id/status updates and archives journeys', async () => {
  const repo = repository();
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repo });
  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  const active = await request(app).patch(`/api/journeys/${created.body.data.id}/status`).send({ status: 'active' }).expect(200);
  assert.equal(active.body.data.status, 'active');
  const completed = await request(app).patch(`/api/journeys/${created.body.data.id}/status`).send({ status: 'completed' }).expect(200);
  assert.equal(completed.body.data.status, 'completed');
  const archived = await request(app).patch(`/api/journeys/${created.body.data.id}/status`).send({ status: 'archived' }).expect(200);
  assert.equal(archived.body.data.status, 'archived');
});

test('PATCH /api/journeys/:id/status rejects invalid status, invalid id, and missing journeys', async () => {
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repository() });
  await request(app).patch('/api/journeys/bad-id/status').send({ status: 'active' }).expect(400, {
    error: { code: 'INVALID_JOURNEY_ID', message: 'Invalid journey id' },
  });
  await request(app).patch('/api/journeys/111111111111111111111111/status').send({ status: 'saved' }).expect(400, {
    error: { code: 'INVALID_JOURNEY_STATUS', message: 'Invalid journey status' },
  });
  await request(app).patch('/api/journeys/222222222222222222222222/status').send({ status: 'active' }).expect(404, {
    error: { code: 'JOURNEY_NOT_FOUND', message: 'Journey not found' },
  });
});

test('GET /api/journeys/:id handles invalid and missing ids', async () => {
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repository() });
  await request(app).get('/api/journeys/bad-id').expect(400, {
    error: { code: 'INVALID_JOURNEY_ID', message: 'Invalid journey id' },
  });
  await request(app).get('/api/journeys/222222222222222222222222').expect(404, {
    error: { code: 'JOURNEY_NOT_FOUND', message: 'Journey not found' },
  });
});

test('guide endpoints start, read, visit, skip, update progress, and complete journeys', async () => {
  const repo = repository();
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repo });
  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  const id = created.body.data.id;
  const firstStopId = created.body.data.orderedStops[0].placeId;
  const secondStopId = created.body.data.orderedStops[1].placeId;

  const started = await request(app).post(`/api/journeys/${id}/start`).expect(200);
  assert.equal(started.body.data.journey.status, 'active');
  assert.equal(started.body.data.currentStop.placeId, firstStopId);

  const guide = await request(app).get(`/api/journeys/${id}/guide`).expect(200);
  assert.equal(guide.body.data.journey.totalStops, 2);

  const visited = await request(app).post(`/api/journeys/${id}/stops/${firstStopId}/visit`).expect(200);
  assert.equal(visited.body.data.journey.visitedCount, 1);

  const skipped = await request(app).post(`/api/journeys/${id}/stops/${secondStopId}/skip`).expect(200);
  assert.equal(skipped.body.data.journey.skippedCount, 1);

  const progress = await request(app).patch(`/api/journeys/${id}/progress`).send({ currentStopIndex: 0 }).expect(200);
  assert.equal(progress.body.data.journey.progress.currentStopIndex, 0);

  const completed = await request(app).post(`/api/journeys/${id}/complete`).expect(200);
  assert.equal(completed.body.data.journey.status, 'completed');
});

test('guide endpoints reject archived changes, invalid ids, missing journeys, and invalid stops', async () => {
  const repo = repository();
  const app = createApp({ isDatabaseReady: async () => true, journeyRepository: repo });
  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  const id = created.body.data.id;
  await request(app).post('/api/journeys/bad-id/start').expect(400, {
    error: { code: 'INVALID_JOURNEY_ID', message: 'Invalid journey id' },
  });
  await request(app).post('/api/journeys/222222222222222222222222/start').expect(404, {
    error: { code: 'JOURNEY_NOT_FOUND', message: 'Journey not found' },
  });
  await request(app).post(`/api/journeys/${id}/stops/not-a-stop/visit`).expect(400, {
    error: { code: 'INVALID_JOURNEY_STOP_ID', message: 'Invalid journey stop id' },
  });
  await request(app).post(`/api/journeys/${id}/stops/222222222222222222222222/visit`).expect(404, {
    error: { code: 'JOURNEY_STOP_NOT_FOUND', message: 'Journey stop not found' },
  });
  await request(app).patch(`/api/journeys/${id}/progress`).send({ currentStopIndex: 99 }).expect(400, {
    error: { code: 'INVALID_JOURNEY_PROGRESS', message: 'Invalid journey progress' },
  });
  await request(app).patch(`/api/journeys/${id}/status`).send({ status: 'archived' }).expect(200);
  await request(app).post(`/api/journeys/${id}/start`).expect(409, {
    error: { code: 'JOURNEY_ARCHIVED', message: 'Archived journey cannot be modified' },
  });
});
