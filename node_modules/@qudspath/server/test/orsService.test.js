import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrsService, OrsServiceError } from '../src/services/orsService.js';

const config = {
  orsApiKey: 'test-key',
  orsBaseUrl: 'https://ors.test',
  orsProfile: 'foot-walking',
  orsTimeoutMs: 50,
};

const providerPayload = {
  features: [{
    geometry: { type: 'LineString', coordinates: [[35.23, 31.78], [35.231, 31.781]] },
    properties: {
      summary: { distance: 420, duration: 360 },
      segments: [{ distance: 420, duration: 360, steps: [{ instruction: 'Head east', distance: 120, duration: 80, way_points: [0, 1] }] }],
    },
  }],
};

test('ORS service normalizes successful GeoJSON responses', async () => {
  const calls = [];
  const service = createOrsService(config, {
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return new Response(JSON.stringify(providerPayload), { status: 200, headers: { 'Content-Type': 'application/json' } });
    },
  });
  const result = await service.getDirections({ start: [35.23, 31.78], end: [35.231, 31.781] });
  assert.equal(calls[0].url, 'https://ors.test/v2/directions/foot-walking/geojson');
  assert.equal(calls[0].options.headers.Authorization, 'test-key');
  assert.equal(result.distanceMeters, 420);
  assert.equal(result.durationSeconds, 360);
  assert.equal(result.geometry.type, 'LineString');
  assert.equal(result.instructions[0].instruction, 'Head east');
  assert.equal(result.source, 'openrouteservice');
});

test('ORS service validates coordinates and missing API key', async () => {
  const service = createOrsService(config, { fetchImpl: async () => { throw new Error('should not call'); } });
  await assert.rejects(
    service.getDirections({ start: [181, 31.78], end: [35.231, 31.781] }),
    error => error instanceof OrsServiceError && error.code === 'ORS_INVALID_COORDINATES',
  );
  const unconfigured = createOrsService({ ...config, orsApiKey: '' });
  await assert.rejects(
    unconfigured.getDirections({ start: [35.23, 31.78], end: [35.231, 31.781] }),
    error => error instanceof OrsServiceError && error.code === 'ORS_NOT_CONFIGURED',
  );
});

test('ORS service maps provider status and timeout errors safely', async () => {
  for (const [status, code] of [[401, 'ORS_AUTH_FAILED'], [403, 'ORS_AUTH_FAILED'], [404, 'ORS_ROUTE_NOT_FOUND'], [429, 'ORS_RATE_LIMITED'], [500, 'ORS_UNAVAILABLE']]) {
    const service = createOrsService(config, { fetchImpl: async () => new Response('{}', { status }) });
    await assert.rejects(
      service.getDirections({ start: [35.23, 31.78], end: [35.231, 31.781] }),
      error => error instanceof OrsServiceError && error.code === code,
    );
  }

  const timeoutService = createOrsService(config, {
    fetchImpl: (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }),
  });
  await assert.rejects(
    timeoutService.getDirections({ start: [35.23, 31.78], end: [35.231, 31.781] }),
    error => error instanceof OrsServiceError && error.code === 'ORS_TIMEOUT',
  );
});
