import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';
import { createAuthRepository } from '../src/repositories/authRepository.js';
import { createGuideRouteRepository } from '../src/repositories/guideRouteRepository.js';
import { seedDemoData } from '../src/services/seedDemoData.js';
import { seedRealData } from '../src/services/seedRealData.js';

let mongo;
let database;
let app;
let failingApp;
let routeCalls;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_guide_routes' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  await seedDemoData(database.models);
  await seedRealData(database.models);
  const authRepository = createAuthRepository(database.models);
  const guideRouteRepository = createGuideRouteRepository(database.models);
  routeCalls = [];
  app = createApp({
    isDatabaseReady: () => database.isReady(),
    authRepository,
    guideRouteRepository,
    routeService: {
      async getDirections({ start, end, waypoints }) {
        routeCalls.push({ start, end, waypoints });
        return {
          distanceMeters: 1234,
          durationSeconds: 987,
          geometry: { type: 'LineString', coordinates: [start, ...waypoints, end] },
          source: 'test-router',
        };
      },
    },
  });
  failingApp = createApp({
    isDatabaseReady: () => database.isReady(),
    authRepository,
    guideRouteRepository,
    routeService: {
      async getDirections() {
        throw new Error('route failure');
      },
    },
  });
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

async function places(count = 3) {
  return database.models.Place.find({ published: true }).sort({ slug: 1 }).limit(count).lean();
}

async function register(email) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/register').send({
    displayName: email.split('@')[0],
    email,
    password: 'secure password 123',
  }).expect(201);
  return { agent, userId: response.body.data.id, email };
}

async function promote(userId, verificationStatus = 'verified') {
  await database.models.User.updateOne({ _id: userId }, { $set: {
    role: 'tour_guide',
    guideProfile: { publicName: 'Guide', languages: ['Arabic'], verificationStatus },
  } }, { runValidators: true });
}

function routePayload(routePlaces, extra = {}) {
  return {
    title: 'Old City Walk',
    description: 'A reusable route for a guided walk.',
    languages: ['ar', 'en'],
    visibility: 'private',
    meetingPoint: { type: 'place', placeId: routePlaces[0]._id.toString() },
    stops: routePlaces.slice(1, 3).map(place => ({ placeId: place._id.toString(), guideNotes: `Stop ${place.slug}` })),
    ...extra,
  };
}

async function createGuide(email = 'guide-routes@example.com', verificationStatus = 'verified') {
  const guide = await register(email);
  await promote(guide.userId, verificationStatus);
  return guide;
}

test('GuideRoute management requires authentication and tour guide role', async () => {
  const routePlaces = await places();
  await request(app).post('/api/guide-routes').send(routePayload(routePlaces)).expect(401, {
    error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required' },
  });
  const normal = await register('normal-guide-route-user@example.com');
  await normal.agent.post('/api/guide-routes').send(routePayload(routePlaces)).expect(403, {
    error: { code: 'INSUFFICIENT_ROLE', message: 'Insufficient role' },
  });
  const guide = await createGuide('guide-route-create@example.com');
  const created = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  assert.equal(created.body.data.guideId, guide.userId);
  assert.equal(created.body.data.status, 'draft');
});

test('GuideRoute create and update whitelist ownership and store allowed draft fields', async () => {
  const routePlaces = await places();
  const guide = await createGuide('guide-route-fields@example.com');
  const attacker = await createGuide('guide-route-attacker@example.com');
  const created = await guide.agent.post('/api/guide-routes').send({
    ...routePayload(routePlaces),
    guideId: attacker.userId,
    status: 'published',
    publishedAt: '2026-01-01T00:00:00.000Z',
  }).expect(201);
  assert.equal(created.body.data.guideId, guide.userId);
  assert.equal(created.body.data.status, 'draft');
  assert.equal(created.body.data.publishedAt, null);
  assert.deepEqual(created.body.data.languages, ['ar', 'en']);

  const patched = await guide.agent.patch(`/api/guide-routes/${created.body.data.id}`).send({
    title: 'Updated walk',
    guideId: attacker.userId,
    status: 'published',
    languages: ['en', 'ar', 'en'],
    meetingPoint: {
      type: 'custom',
      name: 'Gate meeting point',
      location: { type: 'Point', coordinates: [35.23, 31.78] },
    },
  }).expect(200);
  assert.equal(patched.body.data.guideId, guide.userId);
  assert.equal(patched.body.data.status, 'draft');
  assert.deepEqual(patched.body.data.languages, ['en', 'ar']);
  assert.equal(patched.body.data.meetingPoint.type, 'custom');
});

test('GuideRoute ownership is enforced for read, edit, delete, and publish', async () => {
  const routePlaces = await places();
  const guideA = await createGuide('guide-route-owner-a@example.com');
  const guideB = await createGuide('guide-route-owner-b@example.com');
  const created = await guideA.agent.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  const routeId = created.body.data.id;
  await guideB.agent.get(`/api/guide-routes/${routeId}`).expect(404);
  await guideB.agent.patch(`/api/guide-routes/${routeId}`).send({ title: 'Takeover' }).expect(404);
  await guideB.agent.delete(`/api/guide-routes/${routeId}`).expect(404);
  await guideB.agent.post(`/api/guide-routes/${routeId}/publish`).expect(404);
  await guideB.agent.post(`/api/guide-routes/${routeId}/preview`).expect(404);
});

test('GuideRoute preview requires auth, guide role, ownership, and enough valid route data', async () => {
  const routePlaces = await places(4);
  const guide = await createGuide('guide-route-preview-owner@example.com');
  const normal = await register('guide-route-preview-normal@example.com');
  const otherGuide = await createGuide('guide-route-preview-other@example.com');
  const created = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  const routeId = created.body.data.id;

  await request(app).post(`/api/guide-routes/${routeId}/preview`).expect(401);
  await normal.agent.post(`/api/guide-routes/${routeId}/preview`).expect(403);
  await otherGuide.agent.post(`/api/guide-routes/${routeId}/preview`).expect(404);

  const tooShort = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    stops: [{ placeId: routePlaces[1]._id.toString() }],
  })).expect(201);
  await guide.agent.post(`/api/guide-routes/${tooShort.body.data.id}/preview`).expect(400);

  const duplicate = await database.models.GuideRoute.create({
    guideId: guide.userId,
    title: 'Duplicate preview route',
    languages: ['en'],
    visibility: 'private',
    meetingPoint: { type: 'place', placeId: routePlaces[0]._id },
    stops: [
      { placeId: routePlaces[1]._id },
      { placeId: routePlaces[1]._id },
    ],
  });
  await guide.agent.post(`/api/guide-routes/${duplicate._id}/preview`).expect(400);

  const missingPlace = await database.models.GuideRoute.create({
    guideId: guide.userId,
    title: 'Missing place preview route',
    languages: ['en'],
    visibility: 'private',
    meetingPoint: { type: 'place', placeId: routePlaces[0]._id },
    stops: [
      { placeId: routePlaces[1]._id },
      { placeId: '111111111111111111111111' },
    ],
  });
  await guide.agent.post(`/api/guide-routes/${missingPlace._id}/preview`).expect(400);
});

test('GuideRoute preview works for unverified guides, stores geometry, and does not publish', async () => {
  const routePlaces = await places(4);
  const guide = await createGuide('guide-route-preview-unverified@example.com', 'pending');
  const created = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  const previewed = await guide.agent.post(`/api/guide-routes/${created.body.data.id}/preview`).expect(200);

  assert.equal(previewed.body.data.status, 'draft');
  assert.equal(previewed.body.data.publishedAt, null);
  assert.equal(previewed.body.data.geometry.type, 'LineString');
  assert.equal(previewed.body.data.distanceMeters, 1234);
  assert.equal(previewed.body.data.durationSeconds, 987);
  assert.equal(previewed.body.data.routeSource, 'test-router');

  const stored = await database.models.GuideRoute.findById(created.body.data.id).lean();
  assert.equal(stored.status, 'draft');
  assert.equal(stored.publishedAt, null);
  assert.equal(stored.geometry.type, 'LineString');
});

test('GuideRoute preview returns routing failures cleanly', async () => {
  const routePlaces = await places();
  const guide = await createGuide('guide-route-preview-routing@example.com');
  const broken = request.agent(failingApp);
  await broken.post('/api/auth/login').send({ email: guide.email, password: 'secure password 123' }).expect(200);
  const route = await broken.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  await broken.post(`/api/guide-routes/${route.body.data.id}/preview`).expect(502, {
    error: { code: 'GUIDE_ROUTE_GEOMETRY_UNAVAILABLE', message: 'Guide route geometry could not be generated' },
  });
});

test('GuideRoute validates stops, places, languages, and meeting points', async () => {
  const routePlaces = await places();
  const guide = await createGuide('guide-route-validation@example.com');
  await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    languages: [],
  })).expect(400);
  await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    stops: [
      { placeId: routePlaces[1]._id.toString() },
      { placeId: routePlaces[1]._id.toString() },
    ],
  })).expect(400);
  await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    stops: [{ placeId: '111111111111111111111111' }],
  })).expect(400);
  await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    meetingPoint: { type: 'place', placeId: routePlaces[0]._id.toString() },
  })).expect(201);
  const custom = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    meetingPoint: { type: 'custom', name: 'Custom gate', location: { longitude: 35.231, latitude: 31.781 } },
  })).expect(201);
  assert.equal(custom.body.data.meetingPoint.location.type, 'Point');
  await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    meetingPoint: { type: 'custom', name: 'Nowhere', location: { longitude: 200, latitude: 31.781 } },
  })).expect(400);
});

test('publishing requires verified guide status and complete valid route data', async () => {
  const routePlaces = await places(14);
  const unverified = await createGuide('guide-route-unverified@example.com', 'pending');
  const unverifiedRoute = await unverified.agent.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  await unverified.agent.post(`/api/guide-routes/${unverifiedRoute.body.data.id}/publish`).expect(403, {
    error: { code: 'GUIDE_NOT_VERIFIED', message: 'Verified guide status is required' },
  });

  const guide = await createGuide('guide-route-publish@example.com');
  const tooShort = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    stops: [{ placeId: routePlaces[1]._id.toString() }],
  })).expect(201);
  await guide.agent.post(`/api/guide-routes/${tooShort.body.data.id}/publish`).expect(400);

  await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, {
    stops: routePlaces.slice(1, 14).map(place => ({ placeId: place._id.toString() })),
  })).expect(400);
});

test('verified guide can publish, keep visibility independent, and geometry is recalculated after stop edits', async () => {
  const routePlaces = await places(4);
  const guide = await createGuide('guide-route-geometry@example.com');
  const created = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, { visibility: 'public' })).expect(201);
  const published = await guide.agent.post(`/api/guide-routes/${created.body.data.id}/publish`).expect(200);
  assert.equal(published.body.data.status, 'published');
  assert.equal(published.body.data.visibility, 'public');
  assert(published.body.data.publishedAt);
  assert.equal(published.body.data.geometry.type, 'LineString');
  assert.equal(published.body.data.routeSource, 'test-router');
  assert.equal(routeCalls.at(-1).waypoints.length, 1);

  const updated = await guide.agent.patch(`/api/guide-routes/${created.body.data.id}`).send({
    stops: routePlaces.slice(1, 4).map(place => ({ placeId: place._id.toString() })),
  }).expect(200);
  assert.equal(updated.body.data.geometry, null);
  assert.equal(updated.body.data.routeSource, null);
  const republished = await guide.agent.post(`/api/guide-routes/${created.body.data.id}/publish`).expect(200);
  assert.equal(republished.body.data.geometry.coordinates.length, 4);
});

test('draft deletion, published archive, and route failure behavior are safe', async () => {
  const routePlaces = await places();
  const guide = await createGuide('guide-route-lifecycle@example.com');
  const draft = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  await guide.agent.delete(`/api/guide-routes/${draft.body.data.id}`).expect(200);
  await guide.agent.get(`/api/guide-routes/${draft.body.data.id}`).expect(404);

  const created = await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  await guide.agent.post(`/api/guide-routes/${created.body.data.id}/publish`).expect(200);
  await guide.agent.delete(`/api/guide-routes/${created.body.data.id}`).expect(409, {
    error: { code: 'GUIDE_ROUTE_CANNOT_DELETE', message: 'Only draft guide routes can be deleted' },
  });
  const archived = await guide.agent.post(`/api/guide-routes/${created.body.data.id}/archive`).expect(200);
  assert.equal(archived.body.data.status, 'archived');
  assert(await database.models.GuideRoute.findById(created.body.data.id).lean());

  const broken = request.agent(failingApp);
  await broken.post('/api/auth/login').send({ email: guide.email, password: 'secure password 123' }).expect(200);
  const failingRoute = await broken.post('/api/guide-routes').send(routePayload(routePlaces)).expect(201);
  await broken.post(`/api/guide-routes/${failingRoute.body.data.id}/publish`).expect(502, {
    error: { code: 'GUIDE_ROUTE_GEOMETRY_UNAVAILABLE', message: 'Guide route geometry could not be generated' },
  });
});

test('GuideRoute list returns only authenticated guide routes and supports simple filters', async () => {
  const routePlaces = await places();
  const guide = await createGuide('guide-route-list@example.com');
  await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, { title: 'Private draft' })).expect(201);
  await guide.agent.post('/api/guide-routes').send(routePayload(routePlaces, { title: 'Public draft', visibility: 'public' })).expect(201);
  const all = await guide.agent.get('/api/guide-routes').expect(200);
  assert(all.body.meta.count >= 2);
  assert(all.body.data.every(route => route.guideId === guide.userId));
  const publicRoutes = await guide.agent.get('/api/guide-routes?visibility=public').expect(200);
  assert(publicRoutes.body.data.every(route => route.visibility === 'public'));
  await guide.agent.get('/api/guide-routes?status=published-now').expect(400);
});
