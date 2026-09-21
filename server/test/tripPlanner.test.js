import test from 'node:test';
import assert from 'node:assert/strict';
import { planTrip, TripValidationError } from '../src/services/tripPlanner.js';
import { validateAiTripPlan } from '../src/services/aiRecommendationService.js';

const place = (number, overrides = {}) => ({
  id: String(number).padStart(24, '0'),
  slug: `place-${number}`,
  name: { ar: `مكان ${number}`, en: `Place ${number}` },
  placeType: 'attraction', category: 'landmark', interests: ['history'], visitMinutes: 30,
  costMinor: 500, currency: 'ILS', openingHours: null, accessibilityStatus: 'unknown',
  location: { type: 'Point', coordinates: [35.22 + number / 10000, 31.77 + number / 10000] },
  ...overrides,
});

const attractions = [
  place(1), place(2), place(3, { interests: ['islamic', 'spirituality'] }),
  place(4, { interests: ['islamic', 'history'] }), place(5, { interests: ['markets', 'food'] }),
  place(6, { interests: ['markets', 'culture'] }), place(7, { interests: ['culture', 'photography'] }),
];
const hotel = place(20, { slug: 'catalog-hotel', placeType: 'hotel', category: 'hotel', interests: ['culture'], costMinor: 20000 });
const restaurants = [
  place(21, { slug: 'catalog-restaurant-a', placeType: 'restaurant', category: 'restaurant', interests: ['food'], costMinor: 4000 }),
  place(22, { slug: 'catalog-restaurant-b', placeType: 'restaurant', category: 'restaurant', interests: ['food'], costMinor: 4500 }),
  place(23, { slug: 'catalog-restaurant-c', placeType: 'restaurant', category: 'restaurant', interests: ['food'], costMinor: 5000 }),
];
const data = { places: [...attractions, hotel, ...restaurants], routeEdges: [] };
const request = {
  days: 3, arrivalDate: '2026-09-22', totalBudgetMinor: 180000, currency: 'ILS', availableHoursPerDay: 6,
  mode: 'automatic', interests: ['history', 'islamic', 'markets'], pace: 'balanced', preferredLanguage: 'ar',
  startLocation: 'Jaffa Gate', sessionId: 'guest-1',
};

test('automatic three-day trip creates normal unique daily journey plans', async () => {
  const trip = await planTrip(request, data);
  assert.equal(trip.journeyPlans.length, 3);
  assert.equal(trip.plannerSource, 'rules');
  assert.deepEqual(trip.dayDefinitions.map(day => day.dayLabel), ['Day 1', 'Day 2', 'Day 3']);
  assert(trip.dayDefinitions.every((day, index) => day.journeyTitle === `${day.dayLabel} — ${day.theme}` && trip.journeyPlans[index].journeyTitle === day.journeyTitle));
  const ids = trip.journeyPlans.flatMap(day => day.orderedStops.map(stop => stop.placeId));
  assert.equal(ids.length, new Set(ids).size);
  assert(trip.journeyPlans.every(day => day.preferences.sessionId === 'guest-1'));
});

test('custom three-day trip respects each day interests', async () => {
  const trip = await planTrip({
    ...request, mode: 'custom', interests: undefined,
    customDays: [{ day: 1, interests: ['history'] }, { day: 2, interests: ['islamic'] }, { day: 3, interests: ['markets'] }],
  }, data);
  assert.deepEqual(trip.dayDefinitions.map(day => day.interests), [['history'], ['islamic'], ['markets']]);
  assert(trip.journeyPlans[1].orderedStops.every(stop => stop.interests.includes('islamic')));
});

test('trip validation rejects invalid days and budget', async () => {
  await assert.rejects(planTrip({ ...request, days: 11 }, data), error => error instanceof TripValidationError && error.errors.some(item => item.field === 'days'));
  await assert.rejects(planTrip({ ...request, totalBudgetMinor: 0 }, data), error => error instanceof TripValidationError && error.errors.some(item => item.field === 'totalBudgetMinor'));
});

test('AI trip validator rejects unknown and duplicate attraction ids', () => {
  assert.equal(validateAiTripPlan({ days: [{ day: 1, placeIds: ['999999999999999999999999'] }] }, attractions, 1).valid, false);
  assert.equal(validateAiTripPlan({ days: [{ day: 1, placeIds: [attractions[0].id] }, { day: 2, placeIds: [attractions[0].id] }] }, attractions, 2).valid, false);
});

test('AI failure and invalid output fall back to deterministic rules', async () => {
  const failed = await planTrip(request, data, { aiRecommendationService: { async planTrip() { return { source: 'rules', warnings: ['provider failed'] }; } } });
  assert.equal(failed.plannerSource, 'rules');
  assert(failed.warnings.includes('provider failed'));
  const invalid = await planTrip(request, data, { aiRecommendationService: { async planTrip() { return { source: 'ai', result: { days: [{ day: 1, placeIds: ['999999999999999999999999'] }] }, warnings: [] }; } } });
  assert.equal(invalid.plannerSource, 'rules');
  assert(invalid.warnings.some(value => /rejected/i.test(value)));
});

test('hotel and restaurants are selected only from validated catalogs', async () => {
  const trip = await planTrip(request, data);
  assert.equal(trip.hotelRecommendation.placeId, hotel.id);
  assert(trip.restaurantRecommendations.every(item => restaurants.some(candidate => candidate.id === item.recommendation.placeId)));
});

test('budget is calculated on the server from known catalog costs', async () => {
  const trip = await planTrip(request, data);
  const summary = trip.budgetSummary;
  assert.equal(summary.estimatedAccommodationCostMinor, 40000);
  assert.equal(summary.estimatedFoodCostMinor, 13500);
  assert.equal(summary.estimatedTripCostMinor, summary.estimatedAccommodationCostMinor + summary.estimatedFoodCostMinor + summary.estimatedAttractionCostMinor);
  assert.equal(summary.remainingBudgetMinor, request.totalBudgetMinor - summary.estimatedTripCostMinor);
});

test('unknown hospitality costs stay explicit', async () => {
  const unknownData = { ...data, places: data.places.map(item => item.placeType === 'attraction' ? item : { ...item, costMinor: null, currency: null }) };
  const trip = await planTrip(request, unknownData);
  assert.equal(trip.budgetSummary.estimatedTripCostMinor, null);
  assert.equal(trip.budgetSummary.hasUnknownCosts, true);
  assert.deepEqual(trip.budgetSummary.unknownCostCategories, ['accommodation', 'food']);
});
