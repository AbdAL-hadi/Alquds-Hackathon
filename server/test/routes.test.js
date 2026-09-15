import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { OrsServiceError } from '../src/services/orsService.js';

const body = {
  start: { longitude: 35.23028, latitude: 31.78153 },
  end: { longitude: 35.23204, latitude: 31.77865 },
  waypoints: [],
  profile: 'foot-walking',
};

test('POST /api/routes/directions validates input and returns normalized data', async () => {
  const app = createApp({
    isDatabaseReady: async () => false,
    routeService: {
      async getDirections(payload) {
        assert.deepEqual(payload.start, [35.23028, 31.78153]);
        return {
          distanceMeters: 420,
          durationSeconds: 360,
          geometry: { type: 'LineString', coordinates: [[35.23028, 31.78153], [35.23204, 31.77865]] },
          segments: [],
          instructions: [],
          source: 'openrouteservice',
        };
      },
    },
  });
  const response = await request(app).post('/api/routes/directions').send(body).expect(200);
  assert.equal(response.body.data.profile, 'foot-walking');
  assert.equal(response.body.data.distanceMeters, 420);
  assert.equal(response.body.data.source, 'openrouteservice');

  await request(app).post('/api/routes/directions').send({ ...body, start: { longitude: 200, latitude: 31 } }).expect(400);
  await request(app).post('/api/routes/directions').send({ ...body, profile: 'driving-car' }).expect(400);
});

test('POST /api/routes/directions returns clean ORS errors', async () => {
  const app = createApp({
    isDatabaseReady: async () => true,
    routeService: {
      async getDirections() {
        throw new OrsServiceError('ORS_NOT_CONFIGURED', 'Live routing is not configured', 503);
      },
    },
  });
  await request(app).post('/api/routes/directions').send(body).expect(503, {
    error: { code: 'ORS_NOT_CONFIGURED', message: 'Live routing is not configured' },
  });
});
