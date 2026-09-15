import test from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, getCurrentLocation, watchLocation } from '../src/services/geolocation.js';

function setNavigator(value) {
  Object.defineProperty(globalThis, 'navigator', { value, configurable: true });
}

test('getCurrentLocation normalizes successful browser geolocation', async t => {
  const original = globalThis.navigator;
  t.after(() => setNavigator(original));
  setNavigator({
    geolocation: {
      getCurrentPosition(success) {
        success({ coords: { longitude: 35.23, latitude: 31.78, accuracy: 18.4 }, timestamp: Date.parse('2026-09-12T00:00:00Z') });
      },
    },
  });
  const result = await getCurrentLocation();
  assert.equal(result.longitude, 35.23);
  assert.equal(result.latitude, 31.78);
  assert.equal(result.accuracyMeters, 18);
});

test('getCurrentLocation handles permission denied and timeout', async t => {
  const original = globalThis.navigator;
  t.after(() => setNavigator(original));
  setNavigator({ geolocation: { getCurrentPosition(_success, failure) { failure({ code: 1 }); } } });
  await assert.rejects(getCurrentLocation(), error => error.code === 'permission_denied');
  setNavigator({ geolocation: { getCurrentPosition(_success, failure) { failure({ code: 3 }); } } });
  await assert.rejects(getCurrentLocation(), error => error.code === 'timeout');
});

test('watchLocation returns a cleanup that clears watchPosition', () => {
  let cleared = false;
  setNavigator({
    geolocation: {
      watchPosition(success) {
        success({ coords: { longitude: 35.23, latitude: 31.78, accuracy: 10 }, timestamp: Date.now() });
        return 7;
      },
      clearWatch(id) {
        cleared = id === 7;
      },
    },
  });
  let received;
  const cleanup = watchLocation(position => { received = position; });
  cleanup();
  assert.equal(received.latitude, 31.78);
  assert.equal(cleared, true);
  assert(distanceMeters({ longitude: 35.23, latitude: 31.78 }, { longitude: 35.231, latitude: 31.781 }) > 0);
});
