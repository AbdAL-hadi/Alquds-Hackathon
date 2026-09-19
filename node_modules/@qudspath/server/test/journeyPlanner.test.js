import test from 'node:test';
import assert from 'node:assert/strict';
import { JourneyValidationError, planJourney } from '../src/services/journeyPlanner.js';

const basePreferences = {
  selectedDate: '2026-09-12',
  startLocation: 'Damascus Gate',
  availableHours: 2,
  budgetMinor: 1000,
  preferredLanguage: 'ar',
  interests: ['walking'],
  accessibilityRequirements: [],
  pace: 'balanced',
};

const places = [
  { id: '000000000000000000000001', slug: 'a-gate', name: { ar: 'A', en: 'A' }, category: 'landmark', interests: ['walking'], visitMinutes: 20, costMinor: 0, openingHours: null, accessibilityStatus: 'verified_accessible' },
  { id: '000000000000000000000002', slug: 'b-market', name: { ar: 'B', en: 'B' }, category: 'market', interests: ['walking', 'food'], visitMinutes: 20, costMinor: 300, openingHours: null, accessibilityStatus: 'verified_accessible' },
  { id: '000000000000000000000003', slug: 'c-museum', name: { ar: 'C', en: 'C' }, category: 'museum', interests: ['history'], visitMinutes: 60, costMinor: 900, openingHours: null, accessibilityStatus: 'verified_accessible' },
  { id: '000000000000000000000004', slug: 'd-stairs', name: { ar: 'D', en: 'D' }, category: 'viewpoint', interests: ['walking'], visitMinutes: 15, costMinor: 0, openingHours: null, accessibilityStatus: 'verified_not_accessible' },
];

const routeEdges = [
  { fromPlaceId: places[0].id, toPlaceId: places[1].id, walkMinutes: 4 },
  { fromPlaceId: places[1].id, toPlaceId: places[2].id, walkMinutes: 8 },
  { fromPlaceId: places[0].id, toPlaceId: places[2].id, walkMinutes: 20 },
];

test('journey preference validation rejects invalid hours, budget, pace, and empty preferences', () => {
  assert.throws(() => planJourney({
    selectedDate: 'bad',
    startLocation: '',
    availableHours: 0,
    budgetMinor: -1,
    preferredLanguage: 'ar',
    interests: [],
    categories: [],
    pace: 'fast',
  }, { places, routeEdges }), error => error instanceof JourneyValidationError
    && error.errors.some(item => item.field === 'availableHours')
    && error.errors.some(item => item.field === 'budget')
    && error.errors.some(item => item.field === 'pace')
    && error.errors.some(item => item.field === 'interests'));
});

test('planner filters by interests and accessibility requirements', () => {
  const plan = planJourney({ ...basePreferences, accessibilityRequirements: ['wheelchair'] }, { places, routeEdges });
  assert.deepEqual(plan.orderedStops.map(stop => stop.slug), ['a-gate', 'b-market']);
  assert(plan.unmetPreferences.some(item => item.includes('d-stairs')));
});

test('planner respects budget and time constraints and returns warnings', () => {
  const plan = planJourney({ ...basePreferences, availableHours: 0.5, budgetMinor: 100, interests: ['walking', 'history'] }, { places, routeEdges });
  assert.deepEqual(plan.orderedStops.map(stop => stop.slug), ['a-gate']);
  assert(plan.unmetPreferences.some(item => item.includes('Budget limit') || item.includes('available time')));
  assert(plan.warnings.includes('Some preferences could not be fully satisfied.'));
});

test('planner orders nearby stops and calculates travel time from route data', () => {
  const plan = planJourney({ ...basePreferences, interests: ['walking', 'history'], availableHours: 4, budgetMinor: 2000 }, { places, routeEdges });
  assert.deepEqual(plan.orderedStops.map(stop => stop.slug), ['a-gate', 'b-market', 'c-museum', 'd-stairs']);
  assert.equal(plan.orderedStops[1].travelFromPreviousMinutesEstimate, 4);
  assert.equal(plan.orderedStops[2].travelFromPreviousMinutesEstimate, 8);
  assert.equal(plan.estimatedWalkingTravelMinutes, 22);
});

test('curated routes number markers in ascending distance from the selected start point', () => {
  const startCoordinates = { longitude: 35.23, latitude: 31.78 };
  const spatialPlaces = [
    { ...places[0], location: { type: 'Point', coordinates: [35.234, 31.78] } },
    { ...places[1], location: { type: 'Point', coordinates: [35.231, 31.78] } },
    { ...places[2], location: { type: 'Point', coordinates: [35.232, 31.78] } },
  ];
  const plan = planJourney({
    ...basePreferences,
    startCoordinates,
    interests: ['walking', 'history'],
    availableHours: 4,
    budgetMinor: 5000,
  }, { places: spatialPlaces, routeEdges: [] }, {
    candidatePlaceIds: spatialPlaces.map(place => place.id),
    orderByStartDistance: true,
  });
  assert.deepEqual(plan.orderedStops.map(stop => stop.slug), ['b-market', 'c-museum', 'a-gate']);
});

test('planner keeps a Jerusalem itinerary when GPS coordinates are outside the local catalog', () => {
  const spatialPlaces = [
    { ...places[0], location: { type: 'Point', coordinates: [35.234, 31.78] } },
    { ...places[1], location: { type: 'Point', coordinates: [35.231, 31.78] } },
    { ...places[2], location: { type: 'Point', coordinates: [35.232, 31.78] } },
  ];
  const plan = planJourney({
    ...basePreferences,
    startLocation: 'Use my location',
    startCoordinates: { longitude: 35.2547, latitude: 32.249 },
    interests: ['walking', 'history'],
    availableHours: 3,
    budgetMinor: 5000,
  }, { places: spatialPlaces, routeEdges: [] });
  assert.equal(plan.preferences.startCoordinates, null);
  assert.equal(plan.orderedStops.length, 3);
  assert(plan.geometry?.coordinates?.length >= 2);
  assert(plan.warnings.some(warning => /outside the Jerusalem route area/i.test(warning)));
});

test('planner keeps restaurants and hotels opt-in even when their interests match', () => {
  const hospitality = [
    { ...places[0], id: '000000000000000000000005', slug: 'restaurant', placeType: 'restaurant', category: 'restaurant', interests: ['food', 'culture'] },
    { ...places[0], id: '000000000000000000000006', slug: 'hotel', placeType: 'hotel', category: 'hotel', interests: ['culture', 'walking'] },
  ];
  const defaultPlan = planJourney({ ...basePreferences, interests: ['walking', 'food', 'culture'], availableHours: 5 }, { places: hospitality, routeEdges: [] });
  const optedInPlan = planJourney({ ...basePreferences, interests: ['walking', 'food', 'culture'], availableHours: 5, includeRestaurants: true, includeHotels: true }, { places: hospitality, routeEdges: [] });
  assert.equal(defaultPlan.orderedStops.length, 0);
  assert.deepEqual(new Set(optedInPlan.orderedStops.map(stop => stop.placeType)), new Set(['restaurant', 'hotel']));
});
