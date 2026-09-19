import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';
import { createAuthRepository } from '../src/repositories/authRepository.js';
import { createFeedRepository } from '../src/repositories/feedRepository.js';
import { createJourneyRepository } from '../src/repositories/journeyRepository.js';
import { createPassportRepository } from '../src/repositories/passportRepository.js';
import { createPlaceRepository } from '../src/repositories/placeRepository.js';
import { seedDemoData } from '../src/services/seedDemoData.js';

let mongo;
let database;
let app;

const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const journeyInput = {
  selectedDate: '2026-09-12',
  startLocation: 'Damascus Gate',
  availableHours: 2,
  budgetMinor: 5000,
  preferredLanguage: 'ar',
  interests: ['walking', 'culture'],
  accessibilityRequirements: [],
  pace: 'balanced',
};

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_profile' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  await seedDemoData(database.models);
  app = createApp({
    isDatabaseReady: () => database.isReady(),
    authRepository: createAuthRepository(database.models),
    feedRepository: createFeedRepository(database.models),
    journeyRepository: createJourneyRepository(database.models),
    passportRepository: createPassportRepository(database.models),
    placeRepository: createPlaceRepository(database.models),
    mediaStorage: {
      isConfigured: true,
      async upload() { return { imageUrl: 'https://cdn.example.test/profile.jpg', storagePublicId: 'profile-image' }; },
      async delete() {},
    },
  });
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

async function register(agent, email, displayName, sessionId) {
  return agent.post('/api/auth/register').send({ displayName, email, password: 'secure password 123', sessionId }).expect(201);
}

test('Profile requires authentication and returns only the current user data', async () => {
  await request(app).get('/api/profile').expect(401, {
    error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required' },
  });

  const owner = request.agent(app);
  const registered = await register(owner, 'profile-owner@example.com', 'Profile Owner');
  const journey = (await owner.post('/api/journeys').send(journeyInput).expect(201)).body.data;
  const placeId = journey.orderedStops[0].placeId;
  await owner.post(`/api/journeys/${journey.id}/stops/${placeId}/visit`).expect(200);
  await owner.post('/api/feed/posts').attach('image', validPng, { filename: 'memory.png', contentType: 'image/png' }).expect(201);

  const profile = await owner.get('/api/profile?userId=another-user').expect(200);
  assert.equal(profile.body.data.user.id, registered.body.data.id);
  assert.equal(profile.body.data.user.email, 'profile-owner@example.com');
  assert.equal('passwordHash' in profile.body.data.user, false);
  assert.equal(profile.body.data.journeys[0].id, journey.id);
  assert.equal(profile.body.data.journeys[0].visitedStopsCount, 1);
  assert.equal(profile.body.data.journeys[0].progressPercentage > 0, true);
  assert.equal(profile.body.data.passport.visitedPlacesCount, 1);
  assert.equal(profile.body.data.passport.stamps.length > 0, true);
  assert.equal(profile.body.data.feedPostCount, 1);
  assert.equal(profile.body.data.feedPosts[0].author.id, registered.body.data.id);
  assert.equal('email' in profile.body.data.feedPosts[0].author, false);
});

test('Profile update only changes safe fields and cannot change protected ownership data', async () => {
  const owner = request.agent(app);
  const registered = await owner.post('/api/auth/login').send({ email: 'profile-owner@example.com', password: 'secure password 123' }).expect(200);
  const before = await database.models.User.findById(registered.body.data.id).select('+passwordHash').lean();
  const updated = await owner.patch('/api/profile').send({
    displayName: 'Updated Profile Owner',
    preferredLanguage: 'en',
    avatarUrl: 'https://images.example.test/avatar.jpg',
    userId: 'another-user',
    passwordHash: 'not-a-real-hash',
    roles: ['admin'],
    createdAt: '2000-01-01T00:00:00.000Z',
  }).expect(200);
  assert.equal(updated.body.data.displayName, 'Updated Profile Owner');
  assert.equal(updated.body.data.preferredLanguage, 'en');
  assert.equal(updated.body.data.avatarUrl, 'https://images.example.test/avatar.jpg');
  assert.equal('passwordHash' in updated.body.data, false);
  const afterUpdate = await database.models.User.findById(registered.body.data.id).select('+passwordHash').lean();
  assert.equal(afterUpdate.passwordHash, before.passwordHash);
  assert.equal(afterUpdate._id.toString(), registered.body.data.id);
  assert.equal(afterUpdate.roles, undefined);
});

test('another account sees its own empty Profile and cannot select the first account with a query parameter', async () => {
  const other = request.agent(app);
  const registered = await register(other, 'profile-other@example.com', 'Other Profile');
  const profile = await other.get('/api/profile?userId=profile-owner').expect(200);
  assert.equal(profile.body.data.user.id, registered.body.data.id);
  assert.equal(profile.body.data.user.email, 'profile-other@example.com');
  assert.equal(profile.body.data.journeys.length, 0);
  assert.equal(profile.body.data.feedPosts.length, 0);
  assert.equal(profile.body.data.feedPostCount, 0);
});

test('guest Passport stamps survive registration and remain idempotent in Profile', async () => {
  const guest = request.agent(app);
  const sessionId = 'profile-guest-session';
  const journey = (await guest.post('/api/journeys').send({ ...journeyInput, sessionId }).expect(201)).body.data;
  const placeId = journey.orderedStops[0].placeId;
  await guest.post(`/api/journeys/${journey.id}/stops/${placeId}/visit`).send({ sessionId }).expect(200);
  const before = await guest.get(`/api/passport?sessionId=${sessionId}`).expect(200);
  const registered = await register(guest, 'profile-guest@example.com', 'Guest Profile', sessionId);
  const after = await guest.get('/api/profile').expect(200);
  assert.equal(after.body.data.user.id, registered.body.data.id);
  assert.equal(after.body.data.passport.stamps.some(stamp => stamp.key === before.body.data.stamps[0].key), true);
  const stampCount = after.body.data.passport.stamps.length;
  await guest.post(`/api/journeys/${journey.id}/stops/${placeId}/visit`).expect(200);
  const repeated = await guest.get('/api/profile').expect(200);
  assert.equal(repeated.body.data.passport.stamps.length, stampCount);
  assert.equal(repeated.body.data.journeys[0].id, journey.id);
});
