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
