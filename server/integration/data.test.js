import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { demoPlaces, DEMO_DATASET_VERSION } from '../src/data/demoDataset.js';
import { createDatabase } from '../src/db.js';
import { createAdminRepository } from '../src/repositories/adminRepository.js';
import { createJourneyRepository } from '../src/repositories/journeyRepository.js';
import { createPassportRepository } from '../src/repositories/passportRepository.js';
import { createPlaceRepository } from '../src/repositories/placeRepository.js';
import { seedDemoData } from '../src/services/seedDemoData.js';
import { seedRealData } from '../src/services/seedRealData.js';
import { seedHomeData } from '../src/services/seedHomeData.js';
import { seedHospitalityData } from '../src/services/seedHospitalityData.js';

let mongo;
let database;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_s1' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 300 });
  await database.start();
  app = createApp({
    isDatabaseReady: () => database.isReady(),
    placeRepository: createPlaceRepository(database.models),
    journeyRepository: createJourneyRepository(database.models),
    passportRepository: createPassportRepository(database.models),
    adminRepository: createAdminRepository(database.models),
  });
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

test('models are registered only on the createDatabase connection', () => {
  for (const model of Object.values(database.models)) assert.equal(model.db, database.connection);
  assert.equal(mongoose.models.Place, undefined);
});

test('Place rejects invalid coordinates and visit time, and accepts valid data', async () => {
  const base = { ...demoPlaces[0], slug: 'validation-example' };
  await assert.rejects(database.models.Place.create({
    ...base,
    location: { type: 'Point', coordinates: [181, 31.78] },
    visitMinutes: 0,
  }), error => error.name === 'ValidationError'
    && Boolean(error.errors['location.coordinates'])
    && Boolean(error.errors.visitMinutes));

  const place = await database.models.Place.create({ ...base, slug: 'valid-example' });
  assert.equal(place.slug, 'valid-example');
  assert.deepEqual(place.location.coordinates, base.location.coordinates);
});

test('demo seed is idempotent and creates the complete connected dataset', async () => {
  const first = await seedDemoData(database.models);
  const second = await seedDemoData(database.models);
  assert.deepEqual(first.counts, { sources: 1, places: 5, routeNodes: 5, routeEdges: 4, contents: 5 });
  assert.deepEqual(second.counts, first.counts);
  assert.equal(first.changes.places.inserted, 5);
  assert.equal(second.changes.places.inserted, 0);
  assert.equal(second.changes.places.updated, 0);
  assert.equal(second.changes.places.skipped, 5);
  assert.equal(second.changes.places.duplicateRecordsPrevented, 5);
  assert.equal(second.changes.sources.inserted, 0);
  assert.equal(second.changes.sources.updated, 0);
  assert.equal(second.changes.sources.skipped, 1);
});

test('GET /api/places returns only published places with stable ordering and no internals', async () => {
  await database.models.Place.create({
    ...demoPlaces[0], slug: 'private-demo-place', published: false,
    name: { ar: 'خاص', en: 'Private' },
  });
  const response = await request(app).get('/api/places').expect(200);
  assert.equal(response.body.meta.count, 6); // five seed places plus valid-example; private excluded
  assert.equal(response.body.meta.datasetVersion, DEMO_DATASET_VERSION);
  assert.equal(response.body.data.some(place => place.slug === 'private-demo-place'), false);
  assert.deepEqual(response.body.data.map(place => place.slug), [...response.body.data.map(place => place.slug)].sort());
  assert.equal(response.body.data.some(place => '__v' in place || 'published' in place || 'operationalSourceId' in place), false);
});

test('GET /api/places filters by category and interest and validates combinations', async () => {
  const category = await request(app).get('/api/places?category=market').expect(200);
  assert.deepEqual(category.body.data.map(place => place.slug), ['demo-market-lane']);
  const interest = await request(app).get('/api/places?interest=photography').expect(200);
  assert.deepEqual(interest.body.data.map(place => place.slug), ['demo-viewpoint']);
  const both = await request(app).get('/api/places?category=market&interest=history').expect(200);
  assert.equal(both.body.meta.count, 0);
});

test('GET /api/places/:id returns published details, content, and sources', async () => {
  const place = await database.models.Place.findOne({ slug: 'demo-market-lane' }).lean();
  const response = await request(app).get(`/api/places/${place._id}`).expect(200);
  assert.equal(response.body.data.slug, place.slug);
  assert.equal(response.body.data.content.length, 1);
  assert.equal(response.body.data.content[0].language, 'ar');
  assert.equal(response.body.data.content[0].dataMode, 'demo');
  assert.equal(response.body.data.sources.length, 1);
  assert.equal(response.body.data.sources[0].key, 'qudspath-demo-source-v1');
  assert.equal(response.body.data.sources[0].permission, 'Demo data only');
  assert.equal('__v' in response.body.data, false);
});

test('GET /api/places/:id hides unpublished places and distinguishes invalid ids', async () => {
  const hidden = await database.models.Place.findOne({ slug: 'private-demo-place' }).lean();
  await request(app).get(`/api/places/${hidden._id}`).expect(404, {
    error: { code: 'PLACE_NOT_FOUND', message: 'Place not found' },
  });
  await request(app).get(`/api/places/${new mongoose.Types.ObjectId()}`).expect(404);
  await request(app).get('/api/places/nope_value').expect(400, {
    error: { code: 'INVALID_PLACE_ID', message: 'Invalid place id or slug' },
  });
});

test('journey preview, creation, and details use seeded places and route data', async () => {
  const preferences = {
    selectedDate: '2026-09-12',
    startLocation: 'Damascus Gate',
    availableHours: 2,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    interests: ['walking', 'culture'],
    accessibilityRequirements: [],
    pace: 'balanced',
    sessionId: 'integration-session',
  };
  const preview = await request(app).post('/api/journeys/preview').send(preferences).expect(200);
  assert.equal(preview.body.data.status, 'preview');
  assert(preview.body.data.orderedStops.length >= 2);
  assert.equal(preview.body.data.orderedStops[1].travelFromPreviousMinutesEstimate, 3);

  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  assert.equal(created.body.data.status, 'planned');
  assert.equal(created.body.data.sessionId, 'integration-session');

  const details = await request(app).get(`/api/journeys/${created.body.data.id}`).expect(200);
  assert.equal(details.body.data.id, created.body.data.id);
  assert.equal(details.body.data.estimatesAreApproximate, true);

  const list = await request(app).get('/api/journeys?sessionId=integration-session').expect(200);
  assert.equal(list.body.meta.count, 1);
  assert.equal(list.body.data[0].stopsCount, created.body.data.orderedStops.length);
  assert.equal('orderedStops' in list.body.data[0], false);

  const active = await request(app).patch(`/api/journeys/${created.body.data.id}/status`).send({ status: 'active' }).expect(200);
  assert.equal(active.body.data.status, 'active');
  const completed = await request(app).patch(`/api/journeys/${created.body.data.id}/status`).send({ status: 'completed' }).expect(200);
  assert.equal(completed.body.data.status, 'completed');
  const archived = await request(app).patch(`/api/journeys/${created.body.data.id}/status`).send({ status: 'archived' }).expect(200);
  assert.equal(archived.body.data.status, 'archived');
});

test('guided journey mode starts, progresses through stops, and blocks archived changes', async () => {
  const preferences = {
    selectedDate: '2026-09-12',
    startLocation: 'Damascus Gate',
    availableHours: 2,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    interests: ['walking', 'culture'],
    accessibilityRequirements: [],
    pace: 'balanced',
    sessionId: 'guide-session',
  };
  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  const journeyId = created.body.data.id;
  const [firstStop, secondStop] = created.body.data.orderedStops;

  const started = await request(app).post(`/api/journeys/${journeyId}/start`).expect(200);
  assert.equal(started.body.data.journey.status, 'active');
  assert.equal(started.body.data.currentStop.placeId, firstStop.placeId);
  assert(started.body.data.currentStop.guideContent.shortDescription);

  const visited = await request(app).post(`/api/journeys/${journeyId}/stops/${firstStop.placeId}/visit`).expect(200);
  assert.equal(visited.body.data.journey.visitedCount, 1);
  assert.equal(visited.body.data.currentStop.placeId, secondStop.placeId);

  const skipped = await request(app).post(`/api/journeys/${journeyId}/stops/${secondStop.placeId}/skip`).expect(200);
  assert.equal(skipped.body.data.journey.skippedCount, 1);

  const completed = await request(app).post(`/api/journeys/${journeyId}/complete`).expect(200);
  assert.equal(completed.body.data.journey.status, 'completed');

  await request(app).post(`/api/journeys/${journeyId}/stops/not-a-stop/visit`).expect(400);
  await request(app).patch(`/api/journeys/${journeyId}/status`).send({ status: 'archived' }).expect(200);
  await request(app).post(`/api/journeys/${journeyId}/start`).expect(409, {
    error: { code: 'JOURNEY_ARCHIVED', message: 'Archived journey cannot be modified' },
  });
});

test('multiple journeys for one guest keep independent progress and archived journeys cannot continue', async () => {
  const sessionId = 'multi-journey-session';
  const base = {
    selectedDate: '2026-09-12',
    startLocation: 'Damascus Gate',
    availableHours: 3,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    accessibilityRequirements: [],
    pace: 'balanced',
    sessionId,
  };
  const religious = await request(app).post('/api/journeys').send({ ...base, interests: ['culture', 'walking'] }).expect(201);
  const heritage = await request(app).post('/api/journeys').send({ ...base, interests: ['history', 'walking'] }).expect(201);
  assert.notEqual(religious.body.data.id, heritage.body.data.id);

  const list = await request(app).get(`/api/journeys?sessionId=${sessionId}`).expect(200);
  assert.equal(list.body.meta.count, 2);
  assert(list.body.data.every(item => Number.isInteger(item.completedStopsCount)));
  assert(list.body.data.every(item => 'nextStopName' in item));

  const firstStop = religious.body.data.orderedStops[0].placeId;
  await request(app).post(`/api/journeys/${religious.body.data.id}/start`).expect(200);
  await request(app).post(`/api/journeys/${religious.body.data.id}/stops/${firstStop}/visit`).expect(200);

  const religiousDetails = await request(app).get(`/api/journeys/${religious.body.data.id}?sessionId=${sessionId}`).expect(200);
  const heritageDetails = await request(app).get(`/api/journeys/${heritage.body.data.id}?sessionId=${sessionId}`).expect(200);
  assert.equal(religiousDetails.body.data.progress.visitedStops.length, 1);
  assert.equal(heritageDetails.body.data.progress.visitedStops.length, 0);
  assert.equal(heritageDetails.body.data.status, 'planned');

  await request(app).patch(`/api/journeys/${religious.body.data.id}/status?sessionId=${sessionId}`).send({ status: 'archived' }).expect(200);
  await request(app).post(`/api/journeys/${religious.body.data.id}/start`).send({ sessionId }).expect(409, {
    error: { code: 'JOURNEY_ARCHIVED', message: 'Archived journey cannot be modified' },
  });
  const afterArchive = await request(app).get(`/api/journeys?sessionId=${sessionId}`).expect(200);
  assert.equal(afterArchive.body.data.find(item => item.id === religious.body.data.id).status, 'archived');
  assert.equal(afterArchive.body.data.find(item => item.id === heritage.body.data.id).status, 'planned');
});

test('multi-stop progress advances one stop at a time and separates skipped from visited stops', async () => {
  const sessionId = 'step-progress-session';
  const preferences = {
    selectedDate: '2026-09-12',
    startLocation: 'Damascus Gate',
    availableHours: 4,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    interests: ['walking', 'culture', 'history'],
    accessibilityRequirements: [],
    pace: 'balanced',
    sessionId,
  };
  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  assert(created.body.data.orderedStops.length >= 4);
  const [firstStop, secondStop] = created.body.data.orderedStops;
  await request(app).post(`/api/journeys/${created.body.data.id}/start`).send({ sessionId }).expect(200);

  const firstVisit = await request(app).post(`/api/journeys/${created.body.data.id}/stops/${firstStop.placeId}/visit`).send({ sessionId }).expect(200);
  assert.equal(firstVisit.body.data.journey.status, 'active');
  assert.equal(firstVisit.body.data.journey.progress.currentStopIndex, 1);
  assert.equal(firstVisit.body.data.journey.progress.visitedStops.includes(firstStop.placeId), true);
  assert.equal(firstVisit.body.data.journey.progress.skippedStops.includes(firstStop.placeId), false);
  assert.equal(firstVisit.body.data.currentStop.placeId, secondStop.placeId);

  const secondSkip = await request(app).post(`/api/journeys/${created.body.data.id}/stops/${secondStop.placeId}/skip`).send({ sessionId }).expect(200);
  assert.equal(secondSkip.body.data.journey.status, 'active');
  assert.equal(secondSkip.body.data.journey.progress.visitedStops.includes(secondStop.placeId), false);
  assert.equal(secondSkip.body.data.journey.progress.skippedStops.includes(secondStop.placeId), true);
  assert.equal(secondSkip.body.data.journey.progress.currentStopIndex, 2);

  const details = await request(app).get(`/api/journeys/${created.body.data.id}?sessionId=${sessionId}`).expect(200);
  assert.deepEqual(details.body.data.progress.visitedStops, [firstStop.placeId]);
  assert.deepEqual(details.body.data.progress.skippedStops, [secondStop.placeId]);
});

test('passport tracks visited stops, completion stamps, challenges, and local impact', async () => {
  await request(app).get('/api/passport').expect(400, {
    error: { code: 'PASSPORT_IDENTIFIER_REQUIRED', message: 'Passport requires userId or sessionId' },
  });
  const empty = await request(app).get('/api/passport?sessionId=passport-session').expect(200);
  assert.equal(empty.body.data.stamps.length, 0);

  const preferences = {
    selectedDate: '2026-09-12',
    startLocation: 'Damascus Gate',
    availableHours: 3,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    interests: ['walking', 'culture', 'food'],
    accessibilityRequirements: [],
    pace: 'balanced',
    sessionId: 'passport-session',
  };
  const created = await request(app).post('/api/journeys').send(preferences).expect(201);
  const journeyId = created.body.data.id;
  const [firstStop, secondStop] = created.body.data.orderedStops;
  await request(app).post(`/api/journeys/${journeyId}/start`).expect(200);
  const firstVisit = await request(app).post(`/api/journeys/${journeyId}/stops/${firstStop.placeId}/visit`).expect(200);
  assert(firstVisit.body.data.achievements.earned.length > 0);
  const repeatVisit = await request(app).post(`/api/journeys/${journeyId}/stops/${firstStop.placeId}/visit`).expect(200);
  assert.equal(repeatVisit.body.data.achievements.earned.length, 0);
  await request(app).post(`/api/journeys/${journeyId}/stops/${secondStop.placeId}/visit`).expect(200);
  const completed = await request(app).post(`/api/journeys/${journeyId}/complete`).expect(200);
  assert(completed.body.data.completionAchievements.earned.some(stamp => stamp.type === 'journey_completed'));

  const passport = await request(app).get('/api/passport?sessionId=passport-session').expect(200);
  assert(passport.body.data.stamps.some(stamp => stamp.type === 'place_visit'));
  assert(passport.body.data.stamps.some(stamp => stamp.type === 'journey_completed'));
  assert.equal(passport.body.data.completedJourneysCount, 1);
  assert(passport.body.data.visitedPlacesCount >= 2);
  assert(passport.body.data.localImpact.localStopsVisited >= 1);
  assert(passport.body.data.localImpact.score > 0);
  assert(passport.body.data.challenges.some(challenge => challenge.id === 'journey-1' && challenge.completed));

  const challenges = await request(app).get('/api/passport/challenges').expect(200);
  assert(challenges.body.data.some(challenge => challenge.id === 'market-local'));
  const recalculated = await request(app).post('/api/passport/recalculate').send({ sessionId: 'passport-session' }).expect(200);
  assert.equal(recalculated.body.data.completedJourneysCount, 1);
});

test('admin manages places, route edges, and data quality', async () => {
  const summary = await request(app).get('/api/admin/summary').expect(200);
  assert(summary.body.data.totalPlaces >= 5);
  const quality = await request(app).get('/api/admin/quality').expect(200);
  assert(Number.isInteger(quality.body.data.warningsCount));
  const list = await request(app).get('/api/admin/places').expect(200);
  assert(list.body.data.some(place => place.slug === 'demo-market-lane'));

  const payload = {
    slug: 'admin-demo-crafts-stop',
    name: { ar: 'Ù…Ø­Ø·Ø© Ø­Ø±Ù ØªØ¬Ø±ÙŠØ¨ÙŠØ©', en: 'Admin Demo Crafts Stop' },
    description: { ar: 'Ù…Ø­Ø·Ø© ØªØ¬Ø±ÙŠØ¨ÙŠØ© Ù„Ù„Ø­Ø±Ù.', en: 'A demo crafts stop created from admin tools.' },
    category: 'market',
    interests: ['culture', 'walking'],
    visitMinutes: 18,
    costMinor: 0,
    currency: 'ILS',
    coordinates: [35.235, 31.776],
    wheelchairFriendly: true,
    stepFree: true,
    accessibilityNotes: 'Demo accessible admin stop.',
    localImpact: true,
    localImpactCategory: 'crafts',
    localTip: { ar: 'ØªØ¬Ø±Ø¨Ø© Ø­Ø±ÙÙŠØ© Ù…Ø­Ù„ÙŠØ©.', en: 'Demo tip: look for local craft makers.' },
    published: false,
    guideContent: { language: 'en', shortText: 'Admin guide short text.', detailedText: 'Admin guide story text.' },
  };
  const created = await request(app).post('/api/admin/places').send(payload).expect(201);
  assert.equal(created.body.data.slug, payload.slug);
  await request(app).post('/api/admin/places').send(payload).expect(409);
  const updated = await request(app).patch(`/api/admin/places/${created.body.data.id}`).send({ visitMinutes: 22, guideStoryText: 'Updated story.' }).expect(200);
  assert.equal(updated.body.data.visitMinutes, 22);
  const published = await request(app).patch(`/api/admin/places/${created.body.data.id}/publish`).send({ published: true }).expect(200);
  assert.equal(published.body.data.published, true);

  const adminPlace = await database.models.Place.findOne({ slug: payload.slug }).lean();
  const existingPlace = await database.models.Place.findOne({ slug: 'demo-viewpoint' }).lean();
  const route = await request(app).post('/api/admin/routes').send({
    fromPlaceId: existingPlace._id.toString(),
    toPlaceId: adminPlace._id.toString(),
    walkingMinutes: 6,
    distanceMeters: 320,
    accessibilityStatus: 'verified_accessible',
    accessibilityNotes: 'Admin route note.',
  }).expect(201);
  assert.equal(route.body.data.walkingMinutes, 6);
  await request(app).patch(`/api/admin/routes/${route.body.data.id}`).send({ walkingMinutes: 7 }).expect(200);
  await request(app).delete(`/api/admin/routes/${route.body.data.id}`).expect(200);

  const archived = await request(app).delete(`/api/admin/places/${created.body.data.id}`).expect(200);
  assert.equal(archived.body.data.archived, true);
  await request(app).patch('/api/admin/places/not-an-id').send({}).expect(400);
  await request(app).patch(`/api/admin/places/${new mongoose.Types.ObjectId()}`).send({ visitMinutes: 5 }).expect(404);
});

test('home catalog place slugs return distinct details and sources', async () => {
  await seedRealData(database.models);
  await seedHomeData(database.models);
  const expected = {
    'via-dolorosa-jerusalem': 'qudspath-real-osm-v1',
    'mahane-yehuda-market': 'qudspath-home-mahane-v1',
    'dome-of-the-rock': 'qudspath-home-dome-v1',
  };
  const details = {};
  for (const slug of Object.keys(expected)) {
    const response = await request(app).get(`/api/places/${slug}`).expect(200);
    details[slug] = response.body.data;
    assert.equal(response.body.data.slug, slug);
    assert(response.body.data.content.some(content => content.language === 'ar'));
    assert(response.body.data.sources.some(source => source.key === expected[slug]));
  }
  assert.notEqual(details['via-dolorosa-jerusalem'].description.en, details['mahane-yehuda-market'].description.en);
  assert.notEqual(details['mahane-yehuda-market'].description.en, details['dome-of-the-rock'].description.en);
  assert.equal(details['mahane-yehuda-market'].sources.some(source => source.key === expected['dome-of-the-rock']), false);
  assert.equal(details['dome-of-the-rock'].sources.some(source => source.key === expected['mahane-yehuda-market']), false);
});

test('adding a place persists an idempotent stop and recalculates live and fallback routes', async () => {
  const routeCalls = [];
  const routedApp = createApp({
    isDatabaseReady: () => database.isReady(),
    placeRepository: createPlaceRepository(database.models),
    journeyRepository: createJourneyRepository(database.models),
    routeService: {
      async getDirections({ start, end, waypoints }) {
        routeCalls.push({ start, end, waypoints });
        return {
          distanceMeters: 4321,
          durationSeconds: 1234,
          geometry: { type: 'LineString', coordinates: [start, ...waypoints, end] },
          source: 'test-ors',
        };
      },
    },
  });
  const created = await request(routedApp).post('/api/journeys').send({
    selectedDate: '2026-09-12',
    startLocation: 'Damascus Gate',
    startCoordinates: { longitude: 35.22962, latitude: 31.78212 },
    availableHours: 4,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    interests: ['walking', 'culture', 'history'],
    accessibilityRequirements: [],
    pace: 'balanced',
    datasetVersion: 'real-v1',
    sessionId: 'add-stop-session',
  }).expect(201);
  const journeyId = created.body.data.id;
  const mahane = await database.models.Place.findOne({ slug: 'mahane-yehuda-market' }).lean();
  const live = await request(routedApp).post(`/api/journeys/${journeyId}/stops`).send({ placeId: mahane._id.toString() }).expect(200);
  assert.equal(live.body.added, true);
  assert.equal(live.body.alreadyAdded, false);
  assert.equal(live.body.journey.revision, 2);
  assert.equal(live.body.journey.orderedStops.at(-1).placeId, mahane._id.toString());
  assert.equal(live.body.journey.routeSource, 'test-ors');
  assert.equal(live.body.journey.distanceMeters, 4321);
  assert.deepEqual(routeCalls.at(-1).start, [35.22962, 31.78212]);
  assert(routeCalls.at(-1).waypoints.every(point => point.length === 2));

  const duplicate = await request(routedApp).post(`/api/journeys/${journeyId}/stops`).send({ placeId: mahane._id.toString() }).expect(200);
  assert.equal(duplicate.body.added, false);
  assert.equal(duplicate.body.alreadyAdded, true);
  assert.equal(duplicate.body.journey.revision, 2);
  assert.equal(duplicate.body.journey.orderedStops.filter(stop => stop.placeId === mahane._id.toString()).length, 1);

  const fallbackPlace = await database.models.Place.findOne({ slug: 'demo-market-lane' }).lean();
  const fallback = await request(app).post(`/api/journeys/${journeyId}/stops`).send({ placeId: fallbackPlace._id.toString() }).expect(200);
  assert.equal(fallback.body.journey.routeSource, 'static-estimate');
  assert.equal(fallback.body.journey.estimatesAreApproximate, true);
  assert.equal(fallback.body.journey.geometry.type, 'LineString');
  assert.equal(fallback.body.journey.revision, 3);

  await request(app).patch(`/api/journeys/${journeyId}/status`).send({ status: 'completed' }).expect(200);
  const blocked = await request(app).post(`/api/journeys/${journeyId}/stops`).send({ placeId: (await database.models.Place.findOne({ slug: 'demo-viewpoint' }).lean())._id.toString() }).expect(409);
  assert.equal(blocked.body.error.code, 'JOURNEY_COMPLETED');
});

test('an empty planned journey accepts its first real place and exposes a map-ready marker', async () => {
  const empty = await database.models.Journey.create({
    sessionId: 'empty-journey-add-session',
    selectedDate: new Date('2026-09-12T00:00:00.000Z'),
    startLocation: 'Use my location',
    startCoordinates: null,
    destinationCoordinates: null,
    datasetVersion: 'real-v1',
    availableHours: 3,
    budgetMinor: 5000,
    currency: 'ILS',
    preferredLanguage: 'ar',
    interests: ['walking', 'culture'],
    categories: [],
    accessibilityRequirements: [],
    pace: 'balanced',
    selectedPlaces: [],
    orderedStops: [],
    estimatedTotalDurationMinutes: 0,
    estimatedWalkingTravelMinutes: 0,
    estimatedCostMinor: 0,
    warnings: [],
    unmetPreferences: [],
    estimatesAreApproximate: true,
    status: 'planned',
  });
  const place = await database.models.Place.findOne({ slug: 'dome-of-the-rock' }).lean();

  await request(app).post(`/api/journeys/${empty._id}/start`).send({ sessionId: 'empty-journey-add-session' }).expect(409, {
    error: { code: 'JOURNEY_EMPTY', message: 'Add a place before starting this journey' },
  });

  const added = await request(app)
    .post(`/api/journeys/${empty._id}/stops`)
    .send({ placeId: place._id.toString(), sessionId: 'empty-journey-add-session' })
    .expect(200);

  assert.equal(added.body.added, true);
  assert.equal(added.body.alreadyAdded, false);
  assert.equal(added.body.journey.orderedStops.length, 1);
  assert.equal(added.body.journey.orderedStops[0].placeId, place._id.toString());
  assert.deepEqual(added.body.journey.orderedStops[0].location.coordinates, place.location.coordinates);
  assert.equal(added.body.journey.estimatedWalkingTravelMinutes, 0);
  assert.equal(added.body.journey.routeSource, 'static-estimate');

  const persisted = await database.models.Journey.findById(empty._id).lean();
  assert.equal(persisted.orderedStops.length, 1);
  assert.equal(persisted.selectedPlaces[0].toString(), place._id.toString());
});

test('expanded Jerusalem seed stays idempotent with fifteen sourced curated places', async () => {
  const expectedSlugs = [
    'damascus-gate-bab-al-amud',
    'souq-al-qattanin-cotton-merchants-market',
    'al-aqsa-mosque-al-haram-al-sharif',
    'via-dolorosa-jerusalem',
    'church-of-the-holy-sepulchre',
    'jaffa-gate',
    'herods-gate-bab-az-zahra',
    'lions-gate-bab-al-asbat',
    'western-wall',
    'muristan',
    'jerusalem-cardo',
    'tower-of-david',
    'mount-of-olives-viewpoint',
    'dome-of-the-rock',
    'mahane-yehuda-market',
  ];
  const firstReal = await seedRealData(database.models);
  const firstHome = await seedHomeData(database.models);
  const secondReal = await seedRealData(database.models);
  const secondHome = await seedHomeData(database.models);

  assert.equal(firstReal.counts.places, 13);
  assert.equal(firstHome.counts.places, 2);
  assert.equal(secondReal.changes.places.inserted, 0);
  assert.equal(secondHome.changes.places.inserted, 0);

  const places = await database.models.Place.find({ slug: { $in: expectedSlugs } })
    .select('_id slug operationalSourceId')
    .lean();
  assert.equal(places.length, expectedSlugs.length);
  assert.equal(new Set(places.map(place => place.slug)).size, expectedSlugs.length);
  assert(places.every(place => place.operationalSourceId));

  const sourceIds = new Set((await database.models.Source.find({}).select('_id').lean()).map(source => source._id.toString()));
  assert(places.every(place => sourceIds.has(place.operationalSourceId.toString())));
  const response = await request(app).get('/api/places').expect(200);
  assert(expectedSlugs.every(slug => response.body.data.some(place => place.slug === slug)));
});

test('hospitality seed is idempotent and the places API filters sourced restaurants and hotels', async () => {
  const first = await seedHospitalityData(database.models);
  const second = await seedHospitalityData(database.models);
  assert.deepEqual(first.counts, { sources: 14, places: 14, routeNodes: 14, routeEdges: 0, contents: 28 });
  assert.deepEqual(second.counts, first.counts);
  assert.equal(second.changes.places.inserted, 0);
  assert.equal(second.changes.places.skipped, 14);

  const restaurants = await request(app).get('/api/places?type=restaurant&search=hummus&published=true').expect(200);
  assert.deepEqual(restaurants.body.data.map(place => place.slug), ['hummus-ben-sira-jerusalem']);
  assert.equal(restaurants.body.data[0].placeType, 'restaurant');
  assert.equal(restaurants.body.data[0].rating, null);

  const hotels = await request(app).get('/api/places?type=hotel&latitude=31.78&longitude=35.23&radius=2500').expect(200);
  assert(hotels.body.data.length >= 1);
  assert(hotels.body.data.every(place => place.placeType === 'hotel'));
  const detail = await request(app).get('/api/places/abu-shukri-jerusalem').expect(200);
  assert.equal(detail.body.data.name.en, 'Abu Shukri');
  assert(detail.body.data.sources.every(source => source.url.includes('openstreetmap.org')));
});

test('map places API returns only visible published coordinates and applies category and verified-feature filters', async () => {
  const all = await request(app).get('/api/places?map=true&published=true').expect(200);
  assert(all.body.data.length >= 34);
  assert.equal(new Set(all.body.data.map(place => place.id)).size, all.body.data.length);
  assert(all.body.data.every(place => (
    place.mapVisibility === true
    && place.location?.type === 'Point'
    && Array.isArray(place.location.coordinates)
    && place.location.coordinates.length === 2
    && Number.isFinite(place.location.coordinates[0])
    && Number.isFinite(place.location.coordinates[1])
  )));
  assert.equal(all.body.data.some(place => place.slug === 'private-demo-place'), false);

  const religious = await request(app).get('/api/places?map=true&type=religious').expect(200);
  assert(religious.body.data.length > 0);
  assert(religious.body.data.every(place => place.categories.includes('religious')));

  const morning = await request(app).get('/api/places?map=true&feature=morning').expect(200);
  assert.deepEqual(morning.body.data.map(place => place.slug), ['mahane-yehuda-market']);
  assert.deepEqual(morning.body.data[0].bestTime, ['morning']);
  assert(morning.body.data[0].features.includes('morning'));
});
