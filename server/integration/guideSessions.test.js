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

function id(value) {
  return value == null ? null : String(value);
}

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

test('GuideSession lifecycle starts, ends, cancels, rejects bad transitions, and enforces one live session', async () => {
  const guide = await createGuide('guide-session-lifecycle-a@example.com');
  const other = await createGuide('guide-session-lifecycle-b@example.com');
  const normal = await register('guide-session-lifecycle-normal@example.com');
  const route = await createRoute(guide.userId);
  const otherRoute = await createRoute(other.userId);
  const future = await createSession(guide.agent, route._id, { scheduledAt: '2027-01-01T10:00:00.000Z' }).expect(201);

  await request(app).post(`/api/guide-sessions/${future.body.data.id}/start`).expect(401);
  await normal.agent.post(`/api/guide-sessions/${future.body.data.id}/start`).expect(403);
  await other.agent.post(`/api/guide-sessions/${future.body.data.id}/start`).expect(404);

  const started = await guide.agent.post(`/api/guide-sessions/${future.body.data.id}/start`).expect(200);
  assert.equal(started.body.data.status, 'live');
  assert.equal(started.body.data.currentStopIndex, 0);
  assert(started.body.data.startedAt);
  assert.equal(started.body.data.scheduledAt, '2027-01-01T10:00:00.000Z');
  assert.equal(started.body.data.participantCount, 0);

  const second = await createSession(guide.agent, route._id).expect(201);
  await guide.agent.post(`/api/guide-sessions/${second.body.data.id}/start`).expect(409, {
    error: { code: 'GUIDE_ALREADY_HAS_LIVE_SESSION', message: 'Guide already has a live session' },
  });
  await guide.agent.post(`/api/guide-sessions/${future.body.data.id}/start`).expect(409, {
    error: { code: 'GUIDE_SESSION_CANNOT_START', message: 'Only scheduled guide sessions can be started' },
  });
  await guide.agent.post(`/api/guide-sessions/${second.body.data.id}/end`).expect(409, {
    error: { code: 'GUIDE_SESSION_CANNOT_END', message: 'Only live guide sessions can be ended' },
  });

  await other.agent.post(`/api/guide-sessions/${future.body.data.id}/end`).expect(404);
  const ended = await guide.agent.post(`/api/guide-sessions/${future.body.data.id}/end`).expect(200);
  assert.equal(ended.body.data.status, 'ended');
  assert.equal(ended.body.data.currentStopIndex, 0);
  assert(ended.body.data.endedAt);
  await guide.agent.post(`/api/guide-sessions/${future.body.data.id}/end`).expect(409);
  await guide.agent.post(`/api/guide-sessions/${future.body.data.id}/start`).expect(409);
  await guide.agent.patch(`/api/guide-sessions/${future.body.data.id}`).send({ maxParticipants: 10, status: 'scheduled' }).expect(409);

  const cancelled = await guide.agent.post(`/api/guide-sessions/${second.body.data.id}/cancel`).expect(200);
  assert.equal(cancelled.body.data.status, 'cancelled');
  assert(cancelled.body.data.cancelledAt);
  await guide.agent.post(`/api/guide-sessions/${second.body.data.id}/cancel`).expect(409);
  await guide.agent.post(`/api/guide-sessions/${second.body.data.id}/start`).expect(409);

  const liveCancel = await createSession(guide.agent, route._id).expect(201);
  await guide.agent.post(`/api/guide-sessions/${liveCancel.body.data.id}/start`).expect(200);
  await guide.agent.post(`/api/guide-sessions/${liveCancel.body.data.id}/cancel`).expect(409, {
    error: { code: 'GUIDE_SESSION_CANNOT_CANCEL', message: 'Only scheduled guide sessions can be cancelled' },
  });
  await guide.agent.post(`/api/guide-sessions/${liveCancel.body.data.id}/end`).expect(200);
  await guide.agent.post(`/api/guide-sessions/${liveCancel.body.data.id}/cancel`).expect(409);

  const otherSession = await createSession(other.agent, otherRoute._id).expect(201);
  await guide.agent.post(`/api/guide-sessions/${otherSession.body.data.id}/start`).expect(404);
  await guide.agent.post(`/api/guide-sessions/${otherSession.body.data.id}/end`).expect(404);
  await guide.agent.post(`/api/guide-sessions/${otherSession.body.data.id}/cancel`).expect(404);
});

test('GuideSession join preview is authenticated, normalized, private-by-code, and participant-safe', async () => {
  const guide = await createGuide('guide-session-preview-guide@example.com');
  await database.models.User.updateOne({ _id: guide.userId }, { $set: {
    email: 'guide-session-preview-guide@example.com',
    normalizedEmail: 'guide-session-preview-guide@example.com',
    guideProfile: {
      publicName: 'Old City Guide',
      bio: 'Local walks',
      languages: ['Arabic', 'English'],
      profilePhotoUrl: 'https://example.com/guide.jpg',
      yearsOfExperience: 8,
      certification: 'Licensed',
      verificationStatus: 'verified',
    },
  } });
  const route = await createRoute(guide.userId, { visibility: 'private' });
  const session = await createSession(guide.agent, route._id, { visibility: 'private', maxParticipants: 2 }).expect(201);
  const joined = await register('guide-session-preview-joined@example.com');
  const previewer = await register('guide-session-preview-user@example.com');
  await database.models.GuideSession.updateOne({ _id: session.body.data.id }, { $set: {
    participants: [
      { userId: joined.userId, joinedAt: new Date(), lastSeenAt: new Date(), status: 'joined' },
      { userId: previewer.userId, joinedAt: new Date(), lastSeenAt: new Date(), status: 'left' },
    ],
  } });

  await request(app).get(`/api/guide-sessions/join-preview/${session.body.data.joinCode}`).expect(401);
  await previewer.agent.get('/api/guide-sessions/join-preview/not-a-code').expect(400, {
    error: { code: 'INVALID_JOIN_CODE', message: 'Enter a valid session code' },
  });

  const preview = await previewer.agent.get(`/api/guide-sessions/join-preview/ ${session.body.data.joinCode.toLowerCase()} `).expect(200);
  assert.equal(preview.body.data.id, session.body.data.id);
  assert.equal(preview.body.data.routeTitle, 'Old City Heritage Walk');
  assert.equal(preview.body.data.visibility, 'private');
  assert.equal(preview.body.data.guide.publicName, 'Old City Guide');
  assert.equal(preview.body.data.guide.email, undefined);
  assert.equal(preview.body.data.participantCount, 1);
  assert.equal(preview.body.data.maxParticipants, 2);
  assert.equal(preview.body.data.capacityRemaining, 1);
  assert.equal(preview.body.data.isFull, false);
  assert.equal(preview.body.data.alreadyJoined, false);
  assert.equal(preview.body.data.participants, undefined);
  assert.equal(preview.body.data.stops[0].guideNotes, undefined);
  assert(preview.body.data.stops[0].place.name.en);
  assert(preview.body.data.meetingPoint.place.name.en);

  const alreadyJoined = await joined.agent.get(`/api/guide-sessions/join-preview/${session.body.data.joinCode}`).expect(200);
  assert.equal(alreadyJoined.body.data.alreadyJoined, true);

  const ended = await createSession(guide.agent, route._id).expect(201);
  await database.models.GuideSession.updateOne({ _id: ended.body.data.id }, { $set: { status: 'ended' } });
  await previewer.agent.get(`/api/guide-sessions/join-preview/${ended.body.data.joinCode}`).expect(409, {
    error: { code: 'GUIDE_SESSION_NOT_JOINABLE', message: 'This guided session is no longer available to join' },
  });

  const cancelled = await createSession(guide.agent, route._id).expect(201);
  await database.models.GuideSession.updateOne({ _id: cancelled.body.data.id }, { $set: { status: 'cancelled' } });
  await previewer.agent.get(`/api/guide-sessions/join-preview/${cancelled.body.data.joinCode}`).expect(409);
});

test('GuideSession join is auth-bound, idempotent, capacity-safe, and supports rejoin', async () => {
  const guide = await createGuide('guide-session-join-owner@example.com');
  const route = await createRoute(guide.userId);
  const session = await createSession(guide.agent, route._id, { maxParticipants: 3 }).expect(201);
  const user = await register('guide-session-join-user@example.com');
  const otherGuide = await createGuide('guide-session-join-other-guide@example.com');

  await request(app).post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }).expect(401);
  await guide.agent.post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }).expect(403, {
    error: { code: 'GUIDE_CANNOT_JOIN_OWN_SESSION', message: 'Guides cannot join their own session' },
  });

  const joined = await user.agent.post('/api/guide-sessions/join').send({
    joinCode: ` ${session.body.data.joinCode.toLowerCase()} `,
    userId: guide.userId,
    status: 'left',
  }).expect(200);
  assert.equal(joined.body.data.alreadyJoined, true);
  assert.equal(joined.body.data.participants, undefined);
  assert.equal(joined.body.data.stops[0].guideNotes, undefined);
  let stored = await database.models.GuideSession.findById(session.body.data.id).lean();
  assert.equal(stored.participants.length, 1);
  assert.equal(id(stored.participants[0].userId), user.userId);
  assert(stored.participants[0].joinedAt);
  assert(stored.participants[0].lastSeenAt);
  assert.equal(stored.participants[0].status, 'joined');

  await user.agent.post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }).expect(200);
  stored = await database.models.GuideSession.findById(session.body.data.id).lean();
  assert.equal(stored.participants.length, 1);

  await otherGuide.agent.post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }).expect(200);
  await database.models.GuideSession.updateOne(
    { _id: session.body.data.id, 'participants.userId': user.userId },
    { $set: { 'participants.$.status': 'left' } },
  );
  const rejoined = await user.agent.post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }).expect(200);
  assert.equal(rejoined.body.data.participantCount, 2);
  stored = await database.models.GuideSession.findById(session.body.data.id).lean();
  assert.equal(stored.participants.length, 2);
  assert.equal(stored.participants.filter(participant => id(participant.userId) === user.userId && participant.status === 'joined').length, 1);

  const ended = await createSession(guide.agent, route._id).expect(201);
  await database.models.GuideSession.updateOne({ _id: ended.body.data.id }, { $set: { status: 'ended' } });
  await user.agent.post('/api/guide-sessions/join').send({ joinCode: ended.body.data.joinCode }).expect(409);

  const full = await createSession(guide.agent, route._id, { maxParticipants: 1 }).expect(201);
  await user.agent.post('/api/guide-sessions/join').send({ joinCode: full.body.data.joinCode }).expect(200);
  await otherGuide.agent.post('/api/guide-sessions/join').send({ joinCode: full.body.data.joinCode }).expect(409, {
    error: { code: 'GUIDE_SESSION_FULL', message: 'This guided session is full' },
  });
});

test('GuideSession participant reads list only joined sessions and receive safe details', async () => {
  const guide = await createGuide('guide-session-participant-guide@example.com');
  const user = await register('guide-session-participant-user@example.com');
  const otherUser = await register('guide-session-participant-other@example.com');
  const route = await createRoute(guide.userId);
  const scheduled = await createSession(guide.agent, route._id, { scheduledAt: '2026-10-10T08:00:00.000Z' }).expect(201);
  const live = await createSession(guide.agent, route._id).expect(201);
  const ended = await createSession(guide.agent, route._id).expect(201);
  const cancelled = await createSession(guide.agent, route._id).expect(201);
  const left = await createSession(guide.agent, route._id).expect(201);

  await request(app).get('/api/guide-sessions/my-sessions').expect(401);
  for (const session of [scheduled, live, ended, cancelled, left]) {
    await user.agent.post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }).expect(200);
  }
  await database.models.GuideSession.updateOne({ _id: live.body.data.id }, { $set: { status: 'live', startedAt: new Date(), currentStopIndex: 1 } });
  await database.models.GuideSession.updateOne({ _id: ended.body.data.id }, { $set: { status: 'ended', startedAt: new Date(), endedAt: new Date(), currentStopIndex: 1 } });
  await database.models.GuideSession.updateOne({ _id: cancelled.body.data.id }, { $set: { status: 'cancelled', cancelledAt: new Date() } });
  await database.models.GuideSession.updateOne(
    { _id: left.body.data.id, 'participants.userId': user.userId },
    { $set: { 'participants.$.status': 'left' } },
  );

  const listed = await user.agent.get('/api/guide-sessions/my-sessions').expect(200);
  const listedIds = listed.body.data.map(session => session.id);
  assert.deepEqual(new Set(listed.body.data.map(session => session.status)), new Set(['scheduled', 'live', 'ended', 'cancelled']));
  assert(!listedIds.includes(left.body.data.id));
  assert.equal(listed.body.data[0].status, 'live');
  assert.equal(listed.body.data.some(session => session.participants), false);
  assert.equal(listed.body.data.some(session => session.joinCode), false);

  const liveOnly = await user.agent.get('/api/guide-sessions/my-sessions?status=live').expect(200);
  assert.deepEqual(liveOnly.body.data.map(session => session.id), [live.body.data.id]);
  await user.agent.get('/api/guide-sessions/my-sessions?status=bad').expect(400);

  const detail = await user.agent.get(`/api/guide-sessions/participant/${live.body.data.id}`).expect(200);
  assert.equal(detail.body.data.id, live.body.data.id);
  assert.equal(detail.body.data.status, 'live');
  assert.equal(detail.body.data.currentStopIndex, 1);
  assert.equal(detail.body.data.participants, undefined);
  assert.equal(detail.body.data.joinCode, undefined);
  assert.equal(detail.body.data.routeSnapshot, undefined);
  assert.equal(detail.body.data.guide.email, undefined);
  assert.equal(detail.body.data.stops[0].guideNotes, undefined);
  assert(detail.body.data.stops[0].place.name.en);
  assert(detail.body.data.meetingPoint.place.name.en);

  await otherUser.agent.get(`/api/guide-sessions/participant/${live.body.data.id}`).expect(404);
});

test('GuideSession public discovery lists only public joinable sessions with safe details', async () => {
  const guide = await createGuide('guide-session-public-guide@example.com');
  await database.models.User.updateOne({ _id: guide.userId }, { $set: {
    email: 'guide-session-public-guide@example.com',
    normalizedEmail: 'guide-session-public-guide@example.com',
    guideProfile: {
      publicName: 'Public Guide',
      bio: 'Old City walks',
      languages: ['Arabic', 'English'],
      profilePhotoUrl: 'https://example.com/public-guide.jpg',
      yearsOfExperience: 6,
      certification: 'Licensed',
      verificationStatus: 'verified',
    },
  } });
  const otherGuide = await createGuide('guide-session-public-live-guide@example.com');
  const joined = await register('guide-session-public-joined@example.com');
  const left = await register('guide-session-public-left@example.com');
  const route = await createRoute(guide.userId, { languages: ['en'] });
  const otherRoute = await createRoute(otherGuide.userId);

  const scheduled = await createSession(guide.agent, route._id, { scheduledAt: '2027-02-02T10:00:00.000Z', maxParticipants: 2 }).expect(201);
  const later = await createSession(guide.agent, route._id, { scheduledAt: '2027-03-02T10:00:00.000Z' }).expect(201);
  const privateSession = await createSession(guide.agent, route._id, { visibility: 'private' }).expect(201);
  const ended = await createSession(guide.agent, route._id).expect(201);
  const cancelled = await createSession(guide.agent, route._id).expect(201);
  const live = await createSession(otherGuide.agent, otherRoute._id).expect(201);

  await database.models.GuideSession.updateOne({ _id: live.body.data.id }, { $set: { status: 'live', startedAt: new Date(), currentStopIndex: 0 } });
  await database.models.GuideSession.updateOne({ _id: ended.body.data.id }, { $set: { status: 'ended', endedAt: new Date() } });
  await database.models.GuideSession.updateOne({ _id: cancelled.body.data.id }, { $set: { status: 'cancelled', cancelledAt: new Date() } });
  await database.models.GuideSession.updateOne({ _id: scheduled.body.data.id }, { $set: {
    participants: [
      { userId: joined.userId, joinedAt: new Date(), lastSeenAt: new Date(), status: 'joined' },
      { userId: left.userId, joinedAt: new Date(), lastSeenAt: new Date(), status: 'left' },
    ],
  } });

  const listed = await request(app).get('/api/guide-sessions/public').expect(200);
  assert.equal(listed.body.data[0].status, 'live');
  const firstScheduledIndex = listed.body.data.findIndex(session => session.status === 'scheduled');
  assert(firstScheduledIndex > 0);
  assert(listed.body.data.slice(0, firstScheduledIndex).every(session => session.status === 'live'));
  assert(listed.body.data.slice(firstScheduledIndex).every(session => session.status === 'scheduled'));
  assert(listed.body.data.some(session => session.id === scheduled.body.data.id));
  assert(listed.body.data.some(session => session.id === later.body.data.id));
  assert(!listed.body.data.some(session => session.id === privateSession.body.data.id));
  assert(!listed.body.data.some(session => session.id === ended.body.data.id));
  assert(!listed.body.data.some(session => session.id === cancelled.body.data.id));

  const safe = listed.body.data.find(session => session.id === scheduled.body.data.id);
  assert.equal(safe.visibility, 'public');
  assert.equal(safe.routeTitle, 'Old City Heritage Walk');
  assert.equal(safe.guide.publicName, 'Public Guide');
  assert.equal(safe.guide.email, undefined);
  assert.equal(safe.joinCode, undefined);
  assert.equal(safe.participants, undefined);
  assert.equal(safe.currentStopIndex, undefined);
  assert.equal(safe.stops[0].guideNotes, undefined);
  assert(safe.stops[0].place.name.en);
  assert(safe.meetingPoint.place.name.en);
  assert.equal(safe.participantCount, 1);
  assert.equal(safe.maxParticipants, 2);
  assert.equal(safe.capacityRemaining, 1);
  assert.equal(safe.isFull, false);

  const liveOnly = await request(app).get('/api/guide-sessions/public?status=live').expect(200);
  assert(liveOnly.body.data.length >= 1);
  assert(liveOnly.body.data.every(session => session.status === 'live'));
  assert(liveOnly.body.data.some(session => session.id === live.body.data.id));
  const englishOnly = await request(app).get('/api/guide-sessions/public?language=en').expect(200);
  assert(englishOnly.body.data.length >= 1);
  assert(englishOnly.body.data.every(session => session.languages.includes('en')));
  await request(app).get('/api/guide-sessions/public?status=ended').expect(400);
  await request(app).get('/api/guide-sessions/public?language=fr').expect(400);

  const detail = await request(app).get(`/api/guide-sessions/public/${scheduled.body.data.id}`).expect(200);
  assert.equal(detail.body.data.id, scheduled.body.data.id);
  assert.equal(detail.body.data.joinCode, undefined);
  assert.equal(detail.body.data.participants, undefined);
  await request(app).get(`/api/guide-sessions/public/${privateSession.body.data.id}`).expect(404);
  await request(app).get(`/api/guide-sessions/public/${ended.body.data.id}`).expect(404);
  await request(app).get(`/api/guide-sessions/public/${cancelled.body.data.id}`).expect(404);
});

test('GuideSession public join is auth-bound, public-only, idempotent, and capacity-safe', async () => {
  const guide = await createGuide('guide-session-public-join-guide@example.com');
  const liveGuide = await createGuide('guide-session-public-join-live-guide@example.com');
  const route = await createRoute(guide.userId);
  const liveRoute = await createRoute(liveGuide.userId);
  const session = await createSession(guide.agent, route._id, { maxParticipants: 2 }).expect(201);
  const privateSession = await createSession(guide.agent, route._id, { visibility: 'private' }).expect(201);
  const live = await createSession(liveGuide.agent, liveRoute._id).expect(201);
  const user = await register('guide-session-public-join-user@example.com');
  const other = await register('guide-session-public-join-other@example.com');

  await database.models.GuideSession.updateOne({ _id: live.body.data.id }, { $set: { status: 'live', startedAt: new Date(), currentStopIndex: 0 } });

  await request(app).post(`/api/guide-sessions/${session.body.data.id}/join-public`).send({ userId: guide.userId }).expect(401);
  await guide.agent.post(`/api/guide-sessions/${session.body.data.id}/join-public`).expect(403, {
    error: { code: 'GUIDE_CANNOT_JOIN_OWN_SESSION', message: 'Guides cannot join their own session' },
  });
  await user.agent.post(`/api/guide-sessions/${privateSession.body.data.id}/join-public`).expect(404);

  const joined = await user.agent.post(`/api/guide-sessions/${session.body.data.id}/join-public`).send({ userId: guide.userId }).expect(200);
  assert.equal(joined.body.data.alreadyJoined, true);
  assert.equal(joined.body.data.joinCode, undefined);
  assert.equal(joined.body.data.participants, undefined);
  assert.equal(joined.body.data.stops[0].guideNotes, undefined);
  await user.agent.post(`/api/guide-sessions/${session.body.data.id}/join-public`).expect(200);
  let stored = await database.models.GuideSession.findById(session.body.data.id).lean();
  assert.equal(stored.participants.length, 1);
  assert.equal(id(stored.participants[0].userId), user.userId);

  await database.models.GuideSession.updateOne(
    { _id: session.body.data.id, 'participants.userId': user.userId },
    { $set: { 'participants.$.status': 'left' } },
  );
  const rejoined = await user.agent.post(`/api/guide-sessions/${session.body.data.id}/join-public`).expect(200);
  assert.equal(rejoined.body.data.participantCount, 1);

  await other.agent.post(`/api/guide-sessions/${live.body.data.id}/join-public`).expect(200);

  const full = await createSession(guide.agent, route._id, { maxParticipants: 1 }).expect(201);
  await user.agent.post(`/api/guide-sessions/${full.body.data.id}/join-public`).expect(200);
  await other.agent.post(`/api/guide-sessions/${full.body.data.id}/join-public`).expect(409, {
    error: { code: 'GUIDE_SESSION_FULL', message: 'This guided session is full' },
  });

  const race = await createSession(guide.agent, route._id, { maxParticipants: 1 }).expect(201);
  const first = await register('guide-session-public-race-a@example.com');
  const second = await register('guide-session-public-race-b@example.com');
  const results = await Promise.all([
    first.agent.post(`/api/guide-sessions/${race.body.data.id}/join-public`),
    second.agent.post(`/api/guide-sessions/${race.body.data.id}/join-public`),
  ]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  stored = await database.models.GuideSession.findById(race.body.data.id).lean();
  assert.equal(stored.participants.filter(participant => participant.status === 'joined').length, 1);
});

test('GuideSession next-stop is guide-owned, live-only, atomic, and stops at the final stop', async () => {
  const guide = await createGuide('guide-session-next-stop-guide@example.com');
  const otherGuide = await createGuide('guide-session-next-stop-other@example.com');
  const normal = await register('guide-session-next-stop-normal@example.com');
  const route = await createRoute(guide.userId);
  const session = await createSession(guide.agent, route._id).expect(201);
  await normal.agent.post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }).expect(200);

  await request(app).post(`/api/guide-sessions/${session.body.data.id}/next-stop`).expect(401);
  await normal.agent.post(`/api/guide-sessions/${session.body.data.id}/next-stop`).expect(403);
  await otherGuide.agent.post(`/api/guide-sessions/${session.body.data.id}/next-stop`).expect(404);
  await guide.agent.post(`/api/guide-sessions/${session.body.data.id}/next-stop`).send({ currentStopIndex: 99 }).expect(409, {
    error: { code: 'GUIDE_SESSION_CANNOT_ADVANCE', message: 'Only live guide sessions can advance stops' },
  });

  await guide.agent.post(`/api/guide-sessions/${session.body.data.id}/start`).expect(200);
  const before = await database.models.GuideSession.findById(session.body.data.id).lean();
  const advanced = await guide.agent.post(`/api/guide-sessions/${session.body.data.id}/next-stop`).send({ currentStopIndex: 99 }).expect(200);
  const after = await database.models.GuideSession.findById(session.body.data.id).lean();
  assert.equal(advanced.body.data.currentStopIndex, 1);
  assert.equal(after.currentStopIndex, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(after.routeSnapshot)), JSON.parse(JSON.stringify(before.routeSnapshot)));
  assert.deepEqual(JSON.parse(JSON.stringify(after.participants)), JSON.parse(JSON.stringify(before.participants)));
  assert.equal(id(after.createdAt), id(before.createdAt));
  assert.equal(id(after.startedAt), id(before.startedAt));
  assert(after.updatedAt instanceof Date);
  assert.equal(after.endedAt, null);
  assert.equal(after.cancelledAt, null);

  await guide.agent.post(`/api/guide-sessions/${session.body.data.id}/next-stop`).expect(409, {
    error: { code: 'GUIDE_SESSION_AT_FINAL_STOP', message: 'This session is already at the final stop' },
  });
  await guide.agent.post(`/api/guide-sessions/${session.body.data.id}/end`).expect(200);
  await guide.agent.post(`/api/guide-sessions/${session.body.data.id}/next-stop`).expect(409);

  const scheduled = await createSession(guide.agent, route._id).expect(201);
  await guide.agent.post(`/api/guide-sessions/${scheduled.body.data.id}/next-stop`).expect(409);
  await guide.agent.post(`/api/guide-sessions/${scheduled.body.data.id}/cancel`).expect(200);
  await guide.agent.post(`/api/guide-sessions/${scheduled.body.data.id}/next-stop`).expect(409);
});

test('GuideSession concurrent final-slot joins do not exceed maxParticipants', async () => {
  const guide = await createGuide('guide-session-race-guide@example.com');
  const route = await createRoute(guide.userId);
  const session = await createSession(guide.agent, route._id, { maxParticipants: 1 }).expect(201);
  const first = await register('guide-session-race-a@example.com');
  const second = await register('guide-session-race-b@example.com');

  const results = await Promise.all([
    first.agent.post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }),
    second.agent.post('/api/guide-sessions/join').send({ joinCode: session.body.data.joinCode }),
  ]);

  assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
  const stored = await database.models.GuideSession.findById(session.body.data.id).lean();
  assert.equal(stored.participants.filter(participant => participant.status === 'joined').length, 1);
});
