import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/components/RouteMap.jsx', import.meta.url), 'utf8');

test('RouteMap renders journey fallback geometry and marker place actions', () => {
  assert.match(source, /fallbackGeometry/);
  assert.match(source, /fallbackRoutePositions/);
  assert.match(source, /<Marker/);
  assert.match(source, /onExplorePlace\?\.\(\{ \.\.\.stop, placeId:/);
  assert.match(source, /route-map-legend/);
  assert.match(source, /localizedValue\(stop\.name, 'ar'\)/);
  assert.match(source, /localizedValue\(stop\.description, 'ar'\)/);
});

test('RouteMap numbers markers from ordered stop order and keeps route positions in that order', () => {
  assert.match(source, /buildRouteMarkerData\(stops, progress\)/);
  assert.match(source, /stopPositions\.map\(stop => stop\.position\)/);
  assert.match(source, /markerIcon\(stop\.state, \(stop\.stopNumber \|\| index \+ 1\) - 1\)/);
  assert.match(source, /journey-marker--\$\{state\}/);
});

test('RouteMap legend distinguishes visited, current, skipped, and upcoming stops', () => {
  assert.match(source, /Visited/);
  assert.match(source, /Here/);
  assert.match(source, /Skipped/);
  assert.match(source, /Ahead/);
});
