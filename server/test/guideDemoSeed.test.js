import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createDatabase } from '../src/db.js';
import { seedRealData } from '../src/services/seedRealData.js';
import { seedGuideDemoData } from '../src/services/seedGuideDemoData.js';
import { verifyPassword } from '../src/services/authService.js';

test('guide demo seed creates resettable demo accounts, routes, and sessions only', async () => {
  const mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_guide_demo_seed' } });
  const database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  try {
    await database.start();
    await seedRealData(database.models);
    const outsider = await database.models.User.create({
      name: 'Existing User',
      displayName: 'Existing User',
      email: 'existing@example.com',
      normalizedEmail: 'existing@example.com',
      passwordHash: 'placeholder',
      preferredLanguage: 'ar',
      role: 'user',
    });

    const first = await seedGuideDemoData(database.models, { env: { NODE_ENV: 'development' } });
    const second = await seedGuideDemoData(database.models, { env: { NODE_ENV: 'development' } });

    const users = await database.models.User.find({ normalizedEmail: { $in: [first.guide.email, first.traveler.email] } }).select('+passwordHash').lean();
    assert.equal(users.length, 2);
    const guide = users.find(user => user.normalizedEmail === first.guide.email);
    const traveler = users.find(user => user.normalizedEmail === first.traveler.email);
    assert.equal(guide.role, 'tour_guide');
    assert.equal(guide.guideProfile.verificationStatus, 'verified');
    assert.equal(traveler.role, 'user');
    assert.equal(traveler.guideProfile, undefined);
    assert.equal(await verifyPassword(first.guide.password, guide.passwordHash), true);
    assert.equal(await verifyPassword(first.traveler.password, traveler.passwordHash), true);
    assert(await database.models.User.exists({ _id: outsider._id }));

    const routes = await database.models.GuideRoute.find({ guideId: guide._id }).lean();
    assert.equal(routes.length, 2);
    assert.equal(routes.filter(route => route.status === 'published').length, 2);
    assert.equal(routes.filter(route => route.visibility === 'public').length, 1);
    assert.equal(routes.filter(route => route.visibility === 'private').length, 1);
    assert(routes.every(route => route.stops.length >= 3));
    const placeIds = [...new Set(routes.flatMap(route => route.stops.map(stop => String(stop.placeId))))];
    assert.equal(await database.models.Place.countDocuments({ _id: { $in: placeIds } }), placeIds.length);
    assert(routes.every(route => route.geometry?.type === 'LineString'));
    assert(routes.every(route => route.routeSource === 'demo-seed-place-line'));

    const sessions = await database.models.GuideSession.find({ guideId: guide._id }).lean();
    assert.equal(sessions.length, 2);
    assert.equal(sessions.filter(session => session.status === 'scheduled').length, 2);
    assert.equal(sessions.filter(session => session.visibility === 'public').length, 1);
    assert.equal(sessions.filter(session => session.visibility === 'private').length, 1);
    assert(sessions.every(session => session.participants.length === 0));
    assert(sessions.every(session => session.scheduledAt > new Date()));
    assert.deepEqual(new Set(second.sessions.map(session => session.visibility)), new Set(['public', 'private']));

    assert.equal(await database.models.User.countDocuments({ normalizedEmail: first.guide.email }), 1);
    assert.equal(await database.models.User.countDocuments({ normalizedEmail: first.traveler.email }), 1);
    assert.equal(await database.models.GuideRoute.countDocuments({ guideId: guide._id }), 2);
    assert.equal(await database.models.GuideSession.countDocuments({ guideId: guide._id }), 2);
  } finally {
    await database.stop();
    await mongo.stop();
  }
});

test('guide demo seed refuses production', async () => {
  await assert.rejects(
    seedGuideDemoData({}, { env: { NODE_ENV: 'production' } }),
    /Refusing to seed demo data/,
  );
});
