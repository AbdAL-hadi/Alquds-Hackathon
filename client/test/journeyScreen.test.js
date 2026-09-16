import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/JourneyScreen.jsx', import.meta.url), 'utf8');

test('JourneyScreen uses the reusable Leaflet RouteMap with journey data', () => {
  assert.match(source, /import RouteMap from ['"]\.\/components\/RouteMap\.jsx['"]/);
  assert.match(source, /<RouteMap[\s\S]*geometry=\{journey\?\.geometry\}/);
  assert.match(source, /fallbackGeometry=\{fallbackGeometry\}/);
  assert.match(source, /journey\?\.fallbackGeometry/);
  assert.match(source, /routeSource=\{journey\?\.routeSource\}/);
  assert.match(source, /stops=\{stops\}/);
  assert.match(source, /progress=\{progress\}/);
  assert.match(source, /onExplorePlace=\{setSelectedPlace\}/);
  assert.match(source, /journey\.orderedStops|journey\?\.orderedStops/);
  assert.match(source, /buildFallbackGeometry\(stops\)/);
});

test('JourneyScreen no longer contains the old fake SVG map or hard-coded stop list', () => {
  assert.doesNotMatch(source, /StaticRouteMap|const\s+STOPS\s*=|<polyline|fake streets/);
  assert.doesNotMatch(source, /<svg\s+width=['"]100%['"]\s+height=['"]190/);
});
