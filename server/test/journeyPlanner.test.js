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


test('planner uses selected start and destination coordinates instead of a fixed route order', () => {
  const endpointPlaces = [
    {
      ...places[0],
      id: '000000000000000000000011',
      slug: 'near-start',
      routeOrder: 3,
      location: { type: 'Point', coordinates: [35.001, 31] },
    },
    {
      ...places[1],
      id: '000000000000000000000012',
      slug: 'middle',
      routeOrder: 2,
      location: { type: 'Point', coordinates: [35.005, 31] },
    },
    {
      ...places[0],
      id: '000000000000000000000013',
      slug: 'near-destination',
      routeOrder: 1,
      location: { type: 'Point', coordinates: [35.009, 31] },
    },
  ];
  const plan = planJourney({
    ...basePreferences,
    startLocation: 'Selected start',
    startCoordinates: { longitude: 35, latitude: 31 },
    destinationCoordinates: { longitude: 35.01, latitude: 31 },
    availableHours: 4,
  }, { places: endpointPlaces, routeEdges: [] });

  assert.deepEqual(plan.orderedStops.map(stop => stop.slug), ['near-start', 'middle', 'near-destination']);
  assert(plan.orderedStops[0].travelFromPreviousMinutesEstimate > 0);
  assert(plan.estimatedWalkingTravelMinutes > plan.orderedStops
    .reduce((total, stop) => total + stop.travelFromPreviousMinutesEstimate, 0));
});
