import test from 'node:test';
import assert from 'node:assert/strict';
import { realPlaces, realSources, REAL_DATASET_VERSION } from '../src/data/realDataset.js';
import { homePlaces, homeSources, HOME_DATASET_VERSION } from '../src/data/homeDataset.js';
import { demoPlaces } from '../src/data/demoDataset.js';
import { planJourney } from '../src/services/journeyPlanner.js';

const coordinateIsValid = point => point?.type === 'Point'
  && Array.isArray(point.coordinates)
  && point.coordinates.length === 2
  && point.coordinates[0] >= -180 && point.coordinates[0] <= 180
  && point.coordinates[1] >= -90 && point.coordinates[1] <= 90;

test('real-v1 contains the five sourced Old City places with complete bilingual data', () => {
  assert.equal(REAL_DATASET_VERSION, 'real-v1');
  assert.equal(realPlaces.length, 5);
  assert.equal(new Set(realPlaces.map(place => place.slug)).size, 5);
  for (const place of realPlaces) {
    assert(coordinateIsValid(place.location));
    assert(place.name.ar && place.name.en);
    assert(place.description.ar && place.description.en);
    assert(place.detailedDescription.ar && place.detailedDescription.en);
    assert(place.sourceKeys.length > 0);
    assert.equal(place.published, true);
    assert.equal(place.datasetVersion, REAL_DATASET_VERSION);
  }
  const sourceKeys = new Set(realSources.map(source => source.key));
  for (const place of realPlaces) for (const key of place.sourceKeys) assert(sourceKeys.has(key));
});

test('real-v1 demo journey returns the five places in the configured route order', () => {
  const plan = planJourney({
    selectedDate: '2026-09-16',
    startLocation: 'Damascus Gate',
    startCoordinates: { longitude: 35.23035, latitude: 31.78168 },
    availableHours: 4,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    interests: ['walking', 'culture'],
    accessibilityRequirements: [],
    pace: 'balanced',
    datasetVersion: REAL_DATASET_VERSION,
  }, {
    places: realPlaces.map(place => ({ ...place, id: place.slug })),
    routeEdges: [],
  });
  assert.deepEqual(plan.orderedStops.map(stop => stop.slug), realPlaces.map(place => place.slug));
  assert.equal(plan.orderedStops.length, 5);
  assert(plan.orderedStops.every(stop => stop.description.ar && stop.detailedDescription.ar));
});

test('demo Arabic values are stored as normal text, not legacy escape or mojibake output', () => {
  for (const place of demoPlaces) {
    assert.doesNotMatch(place.name.ar, /\\u[0-9a-fA-F]{4}/);
    assert.doesNotMatch(place.name.ar, /[ÃØÙÂ]/);
    assert.doesNotMatch(place.description.ar, /[ÃØÙÂ]/);
    if (place.localTip?.ar) assert.doesNotMatch(place.localTip.ar, /[ÃØÙÂ]/);
  }
});

test('home catalog has independent sourced records for the requested nearby places', () => {
  assert.equal(HOME_DATASET_VERSION, 'home-v1');
  const sourceKeys = new Set(homeSources.map(source => source.key));
  const places = new Map(homePlaces.map(place => [place.slug, place]));
  for (const slug of ['mahane-yehuda-market', 'dome-of-the-rock']) {
    const place = places.get(slug);
    assert(place);
    assert(place.name.ar && place.name.en);
    assert(place.description.ar && place.description.en);
    assert(place.detailedDescription.ar && place.detailedDescription.en);
    assert(place.sourceKeys.length > 0);
    assert(place.sourceKeys.every(key => sourceKeys.has(key)));
    assert(place.imageUrl);
  }
  assert.notEqual(places.get('mahane-yehuda-market').description.en, places.get('dome-of-the-rock').description.en);
});
