import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRouteMarkerData } from '../src/components/routeMarkerData.js';

const stops = [
  { placeId: 'a', slug: 'one', location: { type: 'Point', coordinates: [35.23, 31.78] } },
  { placeId: 'b', slug: 'two', location: { type: 'Point', coordinates: [35.231, 31.781] } },
  { placeId: 'c', slug: 'three', location: { type: 'Point', coordinates: [35.232, 31.782] } },
];

test('route marker data contains exactly one marker per located ordered stop', () => {
  const markers = buildRouteMarkerData(stops, { currentStopIndex: 1, visitedStops: ['a'] });
  assert.equal(markers.length, stops.length);
  assert.deepEqual(markers.map(marker => marker.position), [[31.78, 35.23], [31.781, 35.231], [31.782, 35.232]]);
  assert.deepEqual(markers.map(marker => marker.stopNumber), [1, 2, 3]);
  assert.deepEqual(markers.map(marker => marker.state), ['visited', 'current', 'upcoming']);
});

test('route marker data distinguishes skipped stops from visited stops', () => {
  const markers = buildRouteMarkerData(stops, { currentStopIndex: 2, visitedStops: ['a'], skippedStops: ['b'] });
  assert.deepEqual(markers.map(marker => marker.state), ['visited', 'skipped', 'current']);
});

test('route marker data does not add places outside the current journey', () => {
  const markers = buildRouteMarkerData(stops.slice(0, 1), { currentStopIndex: 0 });
  assert.deepEqual(markers.map(marker => marker.placeId), ['a']);
});
