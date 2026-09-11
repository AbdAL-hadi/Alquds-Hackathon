import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { demoPlaces, DEMO_DATASET_VERSION } from '../src/data/demoDataset.js';
import { createDatabase } from '../src/db.js';
import { createPlaceRepository } from '../src/repositories/placeRepository.js';
import { seedDemoData } from '../src/services/seedDemoData.js';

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
  assert.deepEqual(second, first);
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
  await request(app).get('/api/places/nope').expect(400, {
    error: { code: 'INVALID_PLACE_ID', message: 'Invalid place id' },
  });
});
