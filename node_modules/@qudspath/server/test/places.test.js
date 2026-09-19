import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';

const unusedRepository = {
  async listPublished() { throw new Error('repository should not be called'); },
  async findPublishedById() { throw new Error('repository should not be called'); },
};

test('places endpoints return 503 before touching repository when database is unavailable', async () => {
  const app = createApp({ isDatabaseReady: async () => false, placeRepository: unusedRepository });
  const expected = { error: { code: 'DATABASE_UNAVAILABLE', message: 'Database unavailable' } };
  await request(app).get('/api/places').expect(503, expected);
  await request(app).get('/api/places/invalid').expect(503, expected);
});

test('places list rejects unknown and repeated filters', async () => {
  const app = createApp({ isDatabaseReady: async () => true, placeRepository: unusedRepository });
  const expected = { error: { code: 'INVALID_FILTER', message: 'Invalid place filter' } };
  await request(app).get('/api/places?category=unknown').expect(400, expected);
  await request(app).get('/api/places?interest=walking&interest=history').expect(400, expected);
  await request(app).get('/api/places?type=unknown').expect(400, expected);
  await request(app).get('/api/places?feature=unknown').expect(400, expected);
  await request(app).get('/api/places?map=false').expect(400, expected);
  await request(app).get('/api/places?latitude=31.78&radius=2000').expect(400, expected);
});

test('places list accepts map, category-type, feature, search, and nearby filters', async () => {
  let received = null;
  const repository = {
    async listPublished(filters) {
      received = filters;
      return { data: [], meta: { count: 0 } };
    },
  };
  const app = createApp({ isDatabaseReady: async () => true, placeRepository: repository });
  await request(app).get('/api/places?type=religious&feature=morning&map=true&search=hummus&latitude=31.78&longitude=35.23&radius=1200&published=true').expect(200);
  assert.deepEqual(received, {
    type: 'religious', category: undefined, interest: undefined, feature: 'morning', map: true, search: 'hummus', latitude: 31.78, longitude: 35.23, radius: 1200,
  });
});

test('place details reject malformed ids and slugs', async () => {
  const app = createApp({ isDatabaseReady: async () => true, placeRepository: unusedRepository });
  await request(app).get('/api/places/not_an_object_id').expect(400, {
    error: { code: 'INVALID_PLACE_ID', message: 'Invalid place id or slug' },
  });
});

test('place details accept a stable slug and pass it to the repository', async () => {
  let requestedIdentifier = null;
  const repository = {
    async listPublished() { return { data: [], meta: { count: 0 } }; },
    async findPublishedByIdentifier(identifier) {
      requestedIdentifier = identifier;
      return { data: { id: 'place-id', slug: identifier, name: { ar: 'مكان', en: 'Place' }, sources: [] } };
    },
  };
  const app = createApp({ isDatabaseReady: async () => true, placeRepository: repository });
  await request(app).get('/api/places/via-dolorosa-jerusalem').expect(200);
  assert.equal(requestedIdentifier, 'via-dolorosa-jerusalem');
});

test('duplicate key failures use the common safe error response', async () => {
  const repository = { async listPublished() { const error = new Error('sensitive duplicate details'); error.code = 11000; throw error; } };
  const app = createApp({ isDatabaseReady: async () => true, placeRepository: repository });
  await request(app).get('/api/places').expect(409, {
    error: { code: 'DUPLICATE_RESOURCE', message: 'Resource already exists' },
  });
});
