import test from 'node:test';
import assert from 'node:assert/strict';
import { realPlaces, realSources, REAL_DATASET_VERSION } from '../src/data/realDataset.js';
import { homePlaces, homeSources, HOME_DATASET_VERSION } from '../src/data/homeDataset.js';
import { hospitalityPlaces, hospitalitySources, HOSPITALITY_DATASET_VERSION } from '../src/data/hospitalityDataset.js';
import { demoPlaces } from '../src/data/demoDataset.js';
import { planJourney } from '../src/services/journeyPlanner.js';

const coordinateIsValid = point => point?.type === 'Point'
  && Array.isArray(point.coordinates)
  && point.coordinates.length === 2
  && point.coordinates[0] >= -180 && point.coordinates[0] <= 180
  && point.coordinates[1] >= -90 && point.coordinates[1] <= 90;

test('real-v1 preserves its five core places and expands the curated Jerusalem catalogue', () => {
  assert.equal(REAL_DATASET_VERSION, 'real-v1');
  assert.equal(realPlaces.length, 13);
  assert.equal(new Set(realPlaces.map(place => place.slug)).size, 13);
  for (const slug of ['damascus-gate-bab-al-amud', 'souq-al-qattanin-cotton-merchants-market', 'al-aqsa-mosque-al-haram-al-sharif', 'via-dolorosa-jerusalem', 'church-of-the-holy-sepulchre']) {
    assert(realPlaces.some(place => place.slug === slug));
  }
  for (const place of realPlaces) {
    assert(coordinateIsValid(place.location));
    assert(place.name.ar && place.name.en);
    assert(place.description.ar && place.description.en);
    assert(place.detailedDescription.ar && place.detailedDescription.en);
    assert.match(place.imageUrl, /^https:\/\//);
    assert(place.sourceKeys.length > 0);
    assert.equal(place.published, true);
    assert.equal(place.datasetVersion, REAL_DATASET_VERSION);
  }
  const sourceKeys = new Set(realSources.map(source => source.key));
  for (const place of realPlaces) for (const key of place.sourceKeys) assert(sourceKeys.has(key));
  const audioPlaces = new Map(realPlaces.filter(place => place.audioGuide?.audioUrl).map(place => [place.slug, place.audioGuide.audioUrl]));
  assert.deepEqual([...audioPlaces.keys()].sort(), [
    'church-of-the-holy-sepulchre',
    'damascus-gate-bab-al-amud',
    'souq-al-qattanin-cotton-merchants-market',
    'via-dolorosa-jerusalem',
  ]);
  for (const audioUrl of audioPlaces.values()) assert.match(audioUrl, /^\/audio\/.+\.mp3$/);
});

test('real-v1 planner draws different journeys for different selected preferences', () => {
  const base = {
    selectedDate: '2026-09-16',
    startLocation: 'Damascus Gate',
    startCoordinates: { longitude: 35.23035, latitude: 31.78168 },
    destinationCoordinates: { longitude: 35.22960, latitude: 31.77840 },
    availableHours: 4,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    accessibilityRequirements: [],
    pace: 'balanced',
    datasetVersion: REAL_DATASET_VERSION,
  };
  const planningData = { places: realPlaces.map(place => ({ ...place, id: place.slug })), routeEdges: [] };
  const islamic = planJourney({ ...base, interests: ['islamic', 'spirituality', 'architecture'] }, planningData);
  const christian = planJourney({ ...base, interests: ['christian', 'spirituality', 'history'] }, planningData);
  const markets = planJourney({ ...base, interests: ['markets', 'food', 'culture'] }, planningData);

  // The expanded catalogue can add relevant stops. Keep the assertions tied to
  // the requested themes instead of a historic five-place ordering.
  assert(islamic.orderedStops.some(stop => stop.slug === 'al-aqsa-mosque-al-haram-al-sharif'));
  assert(christian.orderedStops.some(stop => stop.slug === 'church-of-the-holy-sepulchre'));
  assert(markets.orderedStops.some(stop => stop.slug === 'souq-al-qattanin-cotton-merchants-market'));
  assert.notDeepEqual(islamic.orderedStops.map(stop => stop.slug), christian.orderedStops.map(stop => stop.slug));
  assert(islamic.orderedStops.every(stop => stop.description.ar && stop.detailedDescription.ar));
  assert(christian.orderedStops.every(stop => stop.description.ar && stop.detailedDescription.ar));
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
  assert.equal(places.get('dome-of-the-rock').audioGuide.audioUrl, '/audio/dome-of-the-rock.mp3');
  const allCurated = [...realPlaces, ...homePlaces];
  assert.equal(new Set(allCurated.map(place => place.slug)).size, 15);
  for (const slug of ['jaffa-gate', 'herods-gate-bab-az-zahra', 'lions-gate-bab-al-asbat', 'western-wall', 'muristan', 'jerusalem-cardo', 'tower-of-david', 'mount-of-olives-viewpoint']) {
    assert(allCurated.some(place => place.slug === slug));
  }
});

test('hospitality catalog provides sourced restaurants and hotels without invented commercial fields', () => {
  assert.equal(HOSPITALITY_DATASET_VERSION, 'hospitality-v1');
  assert.equal(hospitalityPlaces.filter(place => place.placeType === 'restaurant').length, 8);
  assert.equal(hospitalityPlaces.filter(place => place.placeType === 'hotel').length, 6);
  assert.equal(new Set(hospitalityPlaces.map(place => place.slug)).size, 14);
  const sources = new Map(hospitalitySources.map(source => [source.key, source]));
  for (const place of hospitalityPlaces) {
    assert(coordinateIsValid(place.location));
    assert(place.name.ar && place.name.en);
    assert(place.address.ar && place.address.en);
    assert.match(place.imageUrl, /^https:\/\//);
    assert.equal(place.priceRange, null);
    assert.equal(place.rating, null);
    assert(place.sourceKeys.length === 1 && sources.has(place.sourceKeys[0]));
    assert.match(sources.get(place.sourceKeys[0]).url, /openstreetmap\.org\/(node|way)\//);
  }
});

test('planner excludes hospitality by default and admits it only when requested', () => {
  const preferences = {
    selectedDate: '2026-09-19', startLocation: 'Jerusalem', availableHours: 8, budgetMinor: 5000,
    preferredLanguage: 'ar', interests: ['food', 'culture'], accessibilityRequirements: [], pace: 'balanced',
  };
  const data = { places: hospitalityPlaces.map(place => ({ ...place, id: place.slug })), routeEdges: [] };
  const defaultPlan = planJourney(preferences, data);
  const optedInPlan = planJourney({ ...preferences, includeRestaurants: true }, data);
  assert.equal(defaultPlan.orderedStops.length, 0);
  assert(optedInPlan.orderedStops.length > 0);
  assert(optedInPlan.orderedStops.every(stop => stop.placeType === 'restaurant'));
});

test('planner orders stops along the selected start-to-destination direction', () => {
  const plan = planJourney({
    selectedDate: '2026-09-16',
    startLocation: 'Jaffa Gate',
    startCoordinates: { longitude: 35.22714, latitude: 31.77667 },
    destinationCoordinates: { longitude: 35.23652, latitude: 31.78002 },
    availableHours: 4,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    interests: ['christian', 'spirituality', 'history'],
    accessibilityRequirements: [],
    pace: 'balanced',
    datasetVersion: REAL_DATASET_VERSION,
  }, { places: realPlaces.map(place => ({ ...place, id: place.slug })), routeEdges: [] });

  assert(plan.orderedStops.some(stop => stop.slug === 'church-of-the-holy-sepulchre'));
  assert(plan.orderedStops.some(stop => stop.slug === 'via-dolorosa-jerusalem'));
  assert.equal(plan.geometry.type, 'LineString');
  assert.deepEqual(plan.geometry.coordinates[0], [35.22714, 31.77667]);
  assert.deepEqual(plan.geometry.coordinates.at(-1), [35.23652, 31.78002]);
  assert(plan.distanceMeters > 0);
});
test('planner keeps a simple start-to-destination history route focused', () => {
  const plan = planJourney({
    selectedDate: '2026-09-16',
    startLocation: 'Jaffa Gate',
    startCoordinates: { longitude: 35.22714, latitude: 31.77667 },
    destinationCoordinates: { longitude: 35.23652, latitude: 31.78002 },
    availableHours: 4,
    budgetMinor: 5000,
    preferredLanguage: 'ar',
    interests: ['history'],
    accessibilityRequirements: [],
    pace: 'balanced',
    datasetVersion: REAL_DATASET_VERSION,
  }, { places: realPlaces.map(place => ({ ...place, id: place.slug })), routeEdges: [] });

  assert(plan.orderedStops.length <= 3);
  const placesBySlug = new Map(realPlaces.map(place => [place.slug, place]));
  assert(plan.orderedStops.every(stop => placesBySlug.get(stop.slug)?.interests.includes('history')));
  assert.deepEqual(plan.geometry.coordinates[0], [35.22714, 31.77667]);
  assert.deepEqual(plan.geometry.coordinates.at(-1), [35.23652, 31.78002]);
});
