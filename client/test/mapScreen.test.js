import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const mapScreen = await readFile(new URL('../src/MapScreen.jsx', import.meta.url), 'utf8');
const nav = await readFile(new URL('../src/BottomNav.jsx', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.jsx', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Map is a first-class bottom navigation screen inside the app shell', () => {
  assert.match(nav, /\['map', 'Map', MapIcon\]/);
  assert.match(main, /import MapScreen from '\.\/MapScreen\.jsx'/);
  assert.match(main, /else if \(tab === 'map'\) setView\('map'\)/);
  assert.match(main, /if \(view === 'map'\)/);
  assert.match(main, /<MapScreen[\s\S]*onAddPlace=\{addPlaceToJourney\}/);
  assert.match(styles, /\.map-screen\s*\{[\s\S]*height: 100%;[\s\S]*overflow: hidden;/);
});

test('Map screen loads only map-visible places and converts GeoJSON safely for Leaflet', () => {
  assert.match(mapScreen, /listPlaces\(\{ map: true, published: true \}/);
  assert.match(mapScreen, /const \[longitude, latitude\] = coordinates/);
  assert.match(mapScreen, /return \[latitude, longitude\]/);
  assert.match(mapScreen, /<MapContainer/);
  assert.match(mapScreen, /<Marker/);
  assert.match(mapScreen, /mapVisibility/);
  assert.match(mapScreen, /mapVisibility !== false && toLeafletPosition\(place\)/);
});

test('Map screen supports category, verified-feature, search, details, navigation, and persisted add actions', () => {
  assert.match(mapScreen, /filterMapPlaces/);
  assert.match(mapScreen, /features\.every/);
  assert.match(mapScreen, /nearbyJourney/);
  assert.match(mapScreen, /map-search-results/);
  assert.match(mapScreen, /onViewPlace\?\.\(selectedPlace\)/);
  assert.match(mapScreen, /onNavigatePlace\?\.\(selectedPlace\)/);
  assert.match(mapScreen, /onAddPlace\?\.\(place, journeyId\)/);
  assert.match(mapScreen, /requiresSelection/);
  assert.match(mapScreen, /requiresCreate/);
  assert.match(mapScreen, /alreadyAdded/);
  assert.match(styles, /\.map-place-marker--religious/);
});

test('Map styles keep controls and the selected-place card inside the mobile frame', () => {
  assert.match(styles, /\.map-screen__leaflet\s*\{[\s\S]*inset: 0;[\s\S]*height: 100%;/);
  assert.match(styles, /\.map-place-card\s*\{[\s\S]*position: absolute;[\s\S]*right: 12px;[\s\S]*left: 12px;/);
  assert.match(styles, /\.map-journey-selector\s*\{[\s\S]*position: absolute;[\s\S]*inset: 0;/);
});
