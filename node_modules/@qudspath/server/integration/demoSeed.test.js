import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createDatabase } from '../src/db.js';
import { seedRealData } from '../src/services/seedRealData.js';
import { seedHomeData } from '../src/services/seedHomeData.js';
import { seedHospitalityData } from '../src/services/seedHospitalityData.js';
import { seedGuideDemoData } from '../src/services/seedGuideDemoData.js';
import { assertDemoSeedAllowed } from '../src/services/demoSeedGuard.js';

let mongo;
let database;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_demo_seed' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  await seedRealData(database.models);
  await seedHomeData(database.models);
  await seedHospitalityData(database.models);
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

test('guided demo seed creates the verified guide, traveler, routes, and sessions', async () => {
  const unrelated = await database.models.User.create({
    displayName: 'Unrelated User',
    email: 'unrelated@example.com',
    normalizedEmail: 'unrelated@example.com',
    passwordHash: 'existing-hash',
    preferredLanguage: 'en',
    role: 'user',
  });

  const first = await seedGuideDemoData(database.models);
  assert.equal(first.routes.length, 2);
  assert.equal(first.sessions.length, 2);
  assert.equal(first.guide.role, 'tour_guide');
  assert.equal(first.guide.verificationStatus, 'verified');
  assert.equal(first.traveler.role, 'user');

  const guide = await database.models.User.findById(first.guide.id).lean();
  assert.equal(guide.guideProfile.publicName, 'Jerusalem Heritage Guide');
  assert.deepEqual(guide.guideProfile.languages, ['Arabic', 'English']);
  assert.equal(await database.models.User.countDocuments({ normalizedEmail: 'guide@qudspath.demo' }), 1);
  assert.equal(await database.models.User.countDocuments({ normalizedEmail: 'traveler@qudspath.demo' }), 1);
  assert.ok(await database.models.User.exists({ _id: unrelated._id }));

  const routes = await database.models.GuideRoute.find({ guideId: first.guide.id }).lean();
  assert.equal(routes.length, 2);
  assert.deepEqual(routes.map(route => route.status).sort(), ['published', 'published']);
  assert.deepEqual(routes.map(route => route.visibility).sort(), ['private', 'public']);
  assert.deepEqual(routes.map(route => route.stops.length).sort((a, b) => a - b), [3, 4]);
  for (const route of routes) {
    assert.equal(route.geometry.type, 'LineString');
    assert.equal(route.routeSource, 'demo-deterministic-fallback');
    assert.ok(route.distanceMeters > 0);
    assert.ok(route.durationSeconds > 0);
  }

  const sessions = await database.models.GuideSession.find({ guideId: first.guide.id }).lean();
  assert.equal(sessions.length, 2);
  assert.deepEqual(sessions.map(session => session.status).sort(), ['scheduled', 'scheduled']);
  assert.deepEqual(sessions.map(session => session.visibility).sort(), ['private', 'public']);
  assert.ok(sessions.every(session => session.scheduledAt === null));
  assert.ok(sessions.every(session => /^[A-Z2-9]{6}$/.test(session.joinCode)));

  const second = await seedGuideDemoData(database.models);
  assert.equal(await database.models.User.countDocuments({ normalizedEmail: 'guide@qudspath.demo' }), 1);
  assert.equal(await database.models.User.countDocuments({ normalizedEmail: 'traveler@qudspath.demo' }), 1);
  assert.equal(await database.models.GuideRoute.countDocuments({ guideId: first.guide.id }), 2);
  assert.equal(await database.models.GuideSession.countDocuments({ guideId: first.guide.id }), 2);
  assert.equal(second.routes.length, 2);
  assert.ok(await database.models.User.exists({ _id: unrelated._id }));
});

test('guided demo seed is blocked in production', () => {
  assert.throws(() => assertDemoSeedAllowed({ NODE_ENV: 'production' }), /disabled/);
  assert.doesNotThrow(() => assertDemoSeedAllowed({ NODE_ENV: 'test' }));
});
