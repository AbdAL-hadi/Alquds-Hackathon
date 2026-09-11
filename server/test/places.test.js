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
  const expected = { error: { code: 'INVALID_FILTER', message: 'Invalid category or interest filter' } };
  await request(app).get('/api/places?category=unknown').expect(400, expected);
  await request(app).get('/api/places?interest=walking&interest=history').expect(400, expected);
});

test('place details reject malformed ids', async () => {
  const app = createApp({ isDatabaseReady: async () => true, placeRepository: unusedRepository });
  await request(app).get('/api/places/not-an-object-id').expect(400, {
    error: { code: 'INVALID_PLACE_ID', message: 'Invalid place id' },
  });
});

test('duplicate key failures use the common safe error response', async () => {
  const repository = { async listPublished() { const error = new Error('sensitive duplicate details'); error.code = 11000; throw error; } };
  const app = createApp({ isDatabaseReady: async () => true, placeRepository: repository });
  await request(app).get('/api/places').expect(409, {
    error: { code: 'DUPLICATE_RESOURCE', message: 'Resource already exists' },
  });
});
