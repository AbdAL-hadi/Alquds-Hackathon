import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';
import { createAuthRepository } from '../src/repositories/authRepository.js';
import { createGuideRouteRepository } from '../src/repositories/guideRouteRepository.js';
import { createGuideSessionRepository } from '../src/repositories/guideSessionRepository.js';
import { seedDemoData } from '../src/services/seedDemoData.js';
import { seedRealData } from '../src/services/seedRealData.js';

let mongo;
let database;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_guide_sessions' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  await seedDemoData(database.models);
  await seedRealData(database.models);
  await database.models.GuideSession.init();
  const authRepository = createAuthRepository(database.models);
  app = createApp({
    isDatabaseReady: () => database.isReady(),
    authRepository,
    guideRouteRepository: createGuideRouteRepository(database.models),
    guideSessionRepository: createGuideSessionRepository(database.models),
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

async function createGuide(email, verificationStatus = 'verified') {
  const guide = await register(email);
  await promote(guide.userId, verificationStatus);
  return guide;
}

function geometryFor(routePlaces) {
  return {
    type: 'LineString',
    coordinates: routePlaces.slice(0, 3).map(place => place.location.coordinates),
  };
}

async function createRoute(guideId, extra = {}) {
  const routePlaces = await places(4);
  return database.models.GuideRoute.create({
    guideId,
    title: 'Old City Heritage Walk',
    description: 'A reusable route for a guided walk.',
    languages: ['ar', 'en'],
    visibility: 'public',
    meetingPoint: { type: 'place', placeId: routePlaces[0]._id },
    stops: routePlaces.slice(1, 3).map(place => ({ placeId: place._id, guideNotes: `Stop ${place.slug}` })),
    geometry: geometryFor(routePlaces),
    distanceMeters: 1234,
    durationSeconds: 987,
    routeSource: 'test-router',
    routeUpdatedAt: new Date(),
    status: 'published',
    publishedAt: new Date(),
    ...extra,
  });
}

function createSession(agent, guideRouteId, extra = {}) {
  return agent.post('/api/guide-sessions').send({ guideRouteId: String(guideRouteId), ...extra });
}

test('GuideSession creation requires auth, guide role, verified guide status, and own published route', async () => {
  const routePlaces = await places();
  await request(app).post('/api/guide-sessions').send({ guideRouteId: '111111111111111111111111' }).expect(401);

  const normal = await register('guide-session-normal@example.com');
  await normal.agent.post('/api/guide-sessions').send({ guideRouteId: '111111111111111111111111' }).expect(403);

  const unverified = await createGuide('guide-session-pending@example.com', 'pending');
  const unverifiedRoute = await createRoute(unverified.userId);
  await createSession(unverified.agent, unverifiedRoute._id).expect(403, {
    error: { code: 'GUIDE_NOT_VERIFIED', message: 'Verified guide status is required' },
  });

  const guide = await createGuide('guide-session-owner@example.com');
  const other = await createGuide('guide-session-other@example.com');
  const otherRoute = await createRoute(other.userId);
  await createSession(guide.agent, otherRoute._id).expect(404);

  const route = await createRoute(guide.userId);
  const created = await createSession(guide.agent, route._id, {
    joinCode: 'CLIENT',
    participants: [{ userId: normal.userId }],
    status: 'live',
    currentStopIndex: 0,
  }).expect(201);
  assert.equal(created.body.data.status, 'scheduled');
  assert.equal(created.body.data.participantCount, 0);
  assert.equal(created.body.data.currentStopIndex, null);
  assert.notEqual(created.body.data.joinCode, 'CLIENT');
  assert.match(created.body.data.joinCode, /^[A-Z2-9]{6}$/);
});

test('GuideSession rejects draft, archived, geometryless, and malformed routes', async () => {
  const guide = await createGuide('guide-session-route-state@example.com');
  const draft = await createRoute(guide.userId, { status: 'draft' });
  const archived = await createRoute(guide.userId, { status: 'archived' });
  const noGeometry = await createRoute(guide.userId, { geometry: null, distanceMeters: null, durationSeconds: null });
  const malformed = await createRoute(guide.userId, { stops: [] });

  await createSession(guide.agent, draft._id).expect(409, {
    error: { code: 'GUIDE_ROUTE_NOT_PUBLISHED', message: 'Guide route must be published before creating a session' },
  });
  await createSession(guide.agent, archived._id).expect(409);
  await createSession(guide.agent, noGeometry._id).expect(400);
  await createSession(guide.agent, malformed._id).expect(400);
});

test('GuideSession snapshots route data and does not expose internal participant objects', async () => {
  const guide = await createGuide('guide-session-snapshot@example.com');
  const route = await createRoute(guide.userId);
  const created = await createSession(guide.agent, route._id, { scheduledAt: '2026-10-01T08:00:00.000Z' }).expect(201);

  assert.equal(created.body.data.routeSnapshot.title, 'Old City Heritage Walk');
  assert.deepEqual(
    created.body.data.routeSnapshot.stops.map(stop => stop.guideNotes),
    route.stops.map(stop => stop.guideNotes),
  );
  assert.equal(created.body.data.routeSnapshot.meetingPoint.type, 'place');
  assert.equal(created.body.data.routeSnapshot.geometry.type, 'LineString');
  assert.equal(created.body.data.routeSnapshot.distanceMeters, 1234);
  assert.equal(created.body.data.routeSnapshot.durationSeconds, 987);
  assert.equal(created.body.data.participants, undefined);
  assert.equal(created.body.data.participantCount, 0);

  await database.models.GuideRoute.updateOne({ _id: route._id }, { $set: { title: 'Changed Later', stops: [] } });
  const read = await guide.agent.get(`/api/guide-sessions/${created.body.data.id}`).expect(200);
  assert.equal(read.body.data.routeSnapshot.title, 'Old City Heritage Walk');
  assert.equal(read.body.data.routeSnapshot.stops.length, 2);
});

test('GuideSession join codes are unique and retry after a collision', async () => {
  const authRepository = createAuthRepository(database.models);
  const codes = ['Q7K4M2', 'Q7K4M2', 'N8P3RA'];
  const collisionApp = createApp({
    isDatabaseReady: () => database.isReady(),
    authRepository,
    guideSessionRepository: createGuideSessionRepository(database.models, { generateJoinCode: () => codes.shift() }),
  });
  const guide = await createGuide('guide-session-collision@example.com');
  const agent = request.agent(collisionApp);
  await agent.post('/api/auth/login').send({ email: guide.email, password: 'secure password 123' }).expect(200);
  const firstRoute = await createRoute(guide.userId);
  const secondRoute = await createRoute(guide.userId);

  const first = await createSession(agent, firstRoute._id).expect(201);
  const second = await createSession(agent, secondRoute._id).expect(201);
  assert.equal(first.body.data.joinCode, 'Q7K4M2');
  assert.equal(second.body.data.joinCode, 'N8P3RA');
});

test('GuideSession defaults, limits, visibility rules, ownership reads, filters, and scheduled PATCH allowlist work', async () => {
  const guide = await createGuide('guide-session-patch-a@example.com');
  const other = await createGuide('guide-session-patch-b@example.com');
  const publicRoute = await createRoute(guide.userId, { visibility: 'public' });
  const privateRoute = await createRoute(guide.userId, { visibility: 'private' });

  const defaultSession = await createSession(guide.agent, publicRoute._id).expect(201);
  assert.equal(defaultSession.body.data.maxParticipants, 20);
  assert.equal(defaultSession.body.data.startedAt, null);
  assert.equal(defaultSession.body.data.endedAt, null);
  assert.equal(defaultSession.body.data.cancelledAt, null);

  await createSession(guide.agent, publicRoute._id, { maxParticipants: 0 }).expect(400);
  await createSession(guide.agent, publicRoute._id, { maxParticipants: 51 }).expect(400);
  const custom = await createSession(guide.agent, publicRoute._id, { maxParticipants: 12, visibility: 'private' }).expect(201);
  assert.equal(custom.body.data.maxParticipants, 12);
  assert.equal(custom.body.data.visibility, 'private');
  await createSession(guide.agent, privateRoute._id, { visibility: 'private' }).expect(201);
  await createSession(guide.agent, privateRoute._id, { visibility: 'public' }).expect(400);

  const listed = await guide.agent.get('/api/guide-sessions?visibility=private').expect(200);
  assert(listed.body.data.length >= 2);
  assert(listed.body.data.every(session => session.visibility === 'private'));
  await other.agent.get(`/api/guide-sessions/${custom.body.data.id}`).expect(404);

  const patched = await guide.agent.patch(`/api/guide-sessions/${custom.body.data.id}`).send({
    scheduledAt: '2026-11-02T10:30:00.000Z',
    maxParticipants: 30,
    visibility: 'public',
    guideRouteId: privateRoute._id.toString(),
    routeSnapshot: { title: 'tampered' },
    joinCode: 'AAAAAA',
    participants: [{ userId: other.userId }],
    status: 'live',
    currentStopIndex: 1,
  }).expect(200);
  assert.equal(patched.body.data.maxParticipants, 30);
  assert.equal(patched.body.data.visibility, 'public');
  assert.equal(patched.body.data.status, 'scheduled');
  assert.equal(patched.body.data.currentStopIndex, null);
  assert.notEqual(patched.body.data.joinCode, 'AAAAAA');
  assert.equal(patched.body.data.participantCount, 0);
  assert.equal(patched.body.data.guideRouteId, String(publicRoute._id));

  const privateSource = await createSession(guide.agent, privateRoute._id).expect(201);
  await guide.agent.patch(`/api/guide-sessions/${privateSource.body.data.id}`).send({ visibility: 'public' }).expect(400);

  await database.models.GuideSession.updateOne({ _id: custom.body.data.id }, { $set: { status: 'live' } });
  await guide.agent.patch(`/api/guide-sessions/${custom.body.data.id}`).send({ maxParticipants: 10 }).expect(409, {
    error: { code: 'GUIDE_SESSION_NOT_EDITABLE', message: 'Only scheduled guide sessions can be updated' },
  });
});
