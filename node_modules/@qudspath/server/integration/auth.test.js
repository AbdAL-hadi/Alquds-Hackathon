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
import { seedDemoData } from '../src/services/seedDemoData.js';

let mongo;
let database;
let app;
let authRepository;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_auth' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  await seedDemoData(database.models);
  authRepository = createAuthRepository(database.models);
  app = createApp({
    isDatabaseReady: () => database.isReady(),
    authRepository,
    feedRepository: createFeedRepository(database.models),
    journeyRepository: createJourneyRepository(database.models),
    passportRepository: createPassportRepository(database.models),
  });
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

const journeyInput = {
  selectedDate: '2026-09-12',
  startLocation: 'Damascus Gate',
  availableHours: 2,
  budgetMinor: 5000,
  preferredLanguage: 'ar',
  interests: ['walking', 'culture'],
  accessibilityRequirements: [],
  pace: 'balanced',
  sessionId: 'auth-guest-session',
};

test('register, login, logout, me, and guest data claim use a persistent cookie session', async () => {
  const guest = request.agent(app);
  const created = await guest.post('/api/journeys').send(journeyInput).expect(201);
  const journeyId = created.body.data.id;
  await guest.get('/api/passport?sessionId=auth-guest-session').expect(200);

  const registered = await guest.post('/api/auth/register').send({
    displayName: 'Nour Mansour',
    email: 'NOUR@example.com',
    password: 'correct horse battery staple',
    sessionId: 'auth-guest-session',
  }).expect(201);
  assert.equal(registered.body.data.email, 'nour@example.com');
  assert.equal(registered.body.data.role, 'user');
  assert.equal('guideProfile' in registered.body.data, false);
  assert.equal((await database.models.User.findById(registered.body.data.id).lean()).role, 'user');
  assert.equal('passwordHash' in registered.body.data, false);
  assert.match(registered.headers['set-cookie'][0], /HttpOnly/);

  const me = await guest.get('/api/auth/me').expect(200);
  assert.equal(me.body.data.displayName, 'Nour Mansour');
  assert.equal(me.body.data.role, 'user');
  const journeys = await guest.get('/api/journeys').expect(200);
  assert.deepEqual(journeys.body.data.map(item => item.id), [journeyId]);
  const owned = await database.models.Journey.findById(journeyId).lean();
  assert.equal(owned.userId, registered.body.data.id);
  assert.equal(owned.sessionId, undefined);
  const repeatedClaim = await authRepository.claimGuestData(registered.body.data.id, 'auth-guest-session');
  assert.equal(repeatedClaim.journeys, 0);
  assert.equal(repeatedClaim.passport, false);

  const passport = await guest.get('/api/passport').expect(200);
  assert.equal(passport.body.data.userId, registered.body.data.id);
  assert.equal(passport.body.data.sessionId, null);

  await guest.post('/api/auth/logout').expect(204);
  await guest.get('/api/auth/me').expect(401);
  await guest.post('/api/auth/login').send({ email: 'nour@example.com', password: 'wrong password' }).expect(401, {
    error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
  });
  await guest.post('/api/auth/login').send({ email: 'nour@example.com', password: 'correct horse battery staple' }).expect(200);
  await guest.get(`/api/journeys/${journeyId}`).expect(200);
});

test('public signup ignores guide fields and profile updates cannot grant guide status', async () => {
  const user = request.agent(app);
  const registered = await user.post('/api/auth/register').send({
    displayName: 'Public User',
    email: 'public-guide-attempt@example.com',
    password: 'secure password 123',
    role: 'tour_guide',
    guideProfile: { publicName: 'Forged Guide', verificationStatus: 'verified' },
  }).expect(201);
  assert.equal(registered.body.data.role, 'user');
  assert.equal('guideProfile' in registered.body.data, false);

  for (const path of ['/api/auth/me', '/api/profile']) {
    await user.patch(path).send({
      role: 'tour_guide',
      guideProfile: { verificationStatus: 'verified', publicName: 'Forged Guide' },
      'guideProfile.verificationStatus': 'verified',
    }).expect(200);
  }
  const stored = await database.models.User.findById(registered.body.data.id).lean();
  assert.equal(stored.role, 'user');
  assert.equal(stored.guideProfile, undefined);
  const me = await user.get('/api/auth/me').expect(200);
  assert.equal(me.body.data.role, 'user');
  assert.equal('guideProfile' in me.body.data, false);
});

test('legacy user without stored role can log in, and manual promotion appears in authenticated data', async () => {
  const user = request.agent(app);
  const registered = await user.post('/api/auth/register').send({
    displayName: 'Legacy Guide',
    email: 'legacy-guide@example.com',
    password: 'secure password 123',
  }).expect(201);
  assert.equal(registered.body.data.role, 'user');
  await database.models.User.collection.updateOne({ normalizedEmail: 'legacy-guide@example.com' }, { $unset: { role: '' } });
  assert.equal((await database.models.User.collection.findOne({ normalizedEmail: 'legacy-guide@example.com' })).role, undefined);

  await user.post('/api/auth/logout').expect(204);
  const login = await user.post('/api/auth/login').send({ email: 'legacy-guide@example.com', password: 'secure password 123' }).expect(200);
  assert.equal(login.body.data.role, 'user');
  assert.equal((await user.get('/api/auth/me').expect(200)).body.data.role, 'user');
  assert.equal((await user.get('/api/profile').expect(200)).body.data.user.role, 'user');

  await database.models.User.updateOne({ normalizedEmail: 'legacy-guide@example.com' }, { $set: {
    role: 'tour_guide',
    guideProfile: {
      publicName: 'Local Guide',
      bio: 'Walks through Jerusalem history.',
      languages: ['Arabic', 'English'],
      profilePhotoUrl: 'https://example.test/guide.jpg',
      yearsOfExperience: 5,
      certification: 'Local certification',
      verificationStatus: 'verified',
    },
  } }, { runValidators: true });
  const me = await user.get('/api/auth/me').expect(200);
  assert.equal(me.body.data.role, 'tour_guide');
  assert.deepEqual(me.body.data.guideProfile, {
    publicName: 'Local Guide',
    bio: 'Walks through Jerusalem history.',
    languages: ['Arabic', 'English'],
    profilePhotoUrl: 'https://example.test/guide.jpg',
    yearsOfExperience: 5,
    certification: 'Local certification',
    verificationStatus: 'verified',
  });
  assert.equal('passwordHash' in me.body.data, false);
  assert.equal('_id' in me.body.data.guideProfile, false);
  const profile = await user.get('/api/profile').expect(200);
  assert.equal(profile.body.data.user.role, 'tour_guide');
  assert.deepEqual(profile.body.data.user.guideProfile, me.body.data.guideProfile);
});

test('duplicate emails are rejected and another account cannot access the first account journey', async () => {
  await request(app).post('/api/auth/register').send({
    displayName: 'Another Nour',
    email: 'nour@example.com',
    password: 'correct horse battery staple',
  }).expect(409, {
    error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'An account with this email already exists' },
  });

  const second = request.agent(app);
  await second.post('/api/auth/register').send({
    displayName: 'Second User',
    email: 'second@example.com',
    password: 'another secure password',
  }).expect(201);
  const journey = await database.models.Journey.findOne({ userId: { $ne: null } }).lean();
  await second.get(`/api/journeys/${journey._id}`).expect(404, {
    error: { code: 'JOURNEY_NOT_FOUND', message: 'Journey not found' },
  });
  await second.post(`/api/journeys/${journey._id}/stops`).send({ placeId: journey.orderedStops[0].placeId.toString() }).expect(404, {
    error: { code: 'JOURNEY_NOT_FOUND', message: 'Journey not found' },
  });
});
