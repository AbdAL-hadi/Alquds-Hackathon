import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { createDatabase } from '../src/db.js';
import { createJourneyRepository } from '../src/repositories/journeyRepository.js';
import { createTripRepository } from '../src/repositories/tripRepository.js';
import { createAuthRepository } from '../src/repositories/authRepository.js';
import { seedRealData } from '../src/services/seedRealData.js';
import { seedHomeData } from '../src/services/seedHomeData.js';
import { seedHospitalityData } from '../src/services/seedHospitalityData.js';

let mongo;
let database;
let app;

before(async () => {
  mongo = await MongoMemoryServer.create({ instance: { dbName: 'qudspath_trips' } });
  database = createDatabase({ mongoUri: mongo.getUri(), mongoTimeoutMs: 1000, mongoRetryMs: 200 });
  await database.start();
  await seedRealData(database.models);
  await seedHomeData(database.models);
  await seedHospitalityData(database.models);
  const journeyRepository = createJourneyRepository(database.models);
  app = createApp({
    isDatabaseReady: () => database.isReady(),
    authRepository: createAuthRepository(database.models),
    journeyRepository,
    tripRepository: createTripRepository(database.models),
  });
});

test('registration claims both the guest Trip and its daily Journeys', async () => {
  const guestSession = 'trip-claim-guest';
  const created = await request(app).post('/api/trips').send({ ...tripInput, sessionId: guestSession }).expect(201);
  const agent = request.agent(app);
  await agent.post('/api/auth/register').send({
    displayName: 'Trip Traveler',
    email: 'trip-traveler@example.com',
    password: 'correct horse battery staple',
    sessionId: guestSession,
  }).expect(201);
  const trips = await agent.get('/api/trips').expect(200);
  assert(trips.body.data.some(trip => trip.id === created.body.data.id));
  const journeys = await agent.get('/api/journeys').expect(200);
  assert(created.body.data.journeyIds.every(journeyId => journeys.body.data.some(journey => journey.id === journeyId)));
  await request(app).get(`/api/trips/${created.body.data.id}?sessionId=${guestSession}`).expect(404);
});

after(async () => {
  if (database) await database.stop();
  if (mongo) await mongo.stop();
});

const tripInput = {
  days: 3,
  arrivalDate: '2026-09-22',
  totalBudgetMinor: 180000,
  currency: 'ILS',
  availableHoursPerDay: 5,
  mode: 'automatic',
  interests: ['history', 'islamic', 'markets'],
  pace: 'balanced',
  preferredLanguage: 'ar',
  startLocation: 'Damascus Gate',
  sessionId: 'integration-trip-guest',
};

test('multi-day trip persists a Trip wrapper and normal owned Journeys without duplicate attractions', async () => {
  const preview = await request(app).post('/api/trips/preview').send(tripInput).expect(200);
  assert.equal(preview.body.data.days.length, 3);
  assert.equal(preview.body.data.hotelRecommendation.costMinorEstimate, null);
  assert.equal(preview.body.data.budgetSummary.hasUnknownCosts, true);

  const created = await request(app).post('/api/trips').send(tripInput).expect(201);
  assert.equal(created.body.data.days.length, 3);
  assert.equal(created.body.data.journeyIds.length, 3);
  assert(created.body.data.days.every(day => day.journey?.status === 'planned'));
  assert.deepEqual(created.body.data.days.map(day => day.dayLabel), ['Day 1', 'Day 2', 'Day 3']);
  assert(created.body.data.days.every(day => day.journeyTitle === day.journey.journeyTitle && day.journeyTitle.startsWith(`${day.dayLabel} — `)));
  const attractionIds = created.body.data.days.flatMap(day => day.journey.orderedStops.map(stop => stop.placeId));
  assert.equal(attractionIds.length, new Set(attractionIds).size);
  assert(created.body.data.restaurantRecommendations.every(item => item.recommendation.placeId));

  const listed = await request(app).get('/api/trips?sessionId=integration-trip-guest').expect(200);
  assert.equal(listed.body.meta.count, 1);
  const loaded = await request(app).get(`/api/trips/${created.body.data.id}?sessionId=integration-trip-guest`).expect(200);
  assert.deepEqual(loaded.body.data.journeyIds, created.body.data.journeyIds);
  await request(app).get(`/api/trips/${created.body.data.id}?sessionId=someone-else`).expect(404);
});
