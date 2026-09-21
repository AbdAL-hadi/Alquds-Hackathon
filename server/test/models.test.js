import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createModels } from '../src/models/index.js';

const validPlace = {
  slug: 'validation-place',
  name: { ar: 'مكان تجريبي', en: 'Validation Place' },
  description: { ar: 'وصف تجريبي', en: 'Validation description' },
  location: { type: 'Point', coordinates: [35.23, 31.78] },
  category: 'landmark',
  interests: ['walking'],
  visitMinutes: 15,
  costMinor: null,
  currency: null,
  openingHours: null,
  timezone: 'Asia/Jerusalem',
  operationalSourceId: null,
  verifiedAt: null,
  isLocal: null,
  published: true,
  datasetVersion: 'demo-v1',
  dataMode: 'demo',
};

test('model factory binds every model to the supplied connection, not the default connection', async () => {
  const connection = mongoose.createConnection();
  try {
    const models = createModels(connection);
    for (const model of Object.values(models)) assert.equal(model.db, connection);
    assert.equal(mongoose.models.Place, undefined);
  } finally {
    await connection.close();
  }
});

test('Place validation rejects invalid coordinates and visit time and accepts a valid place', async () => {
  const connection = mongoose.createConnection();
  try {
    const { Place } = createModels(connection);
    const invalid = new Place({
      ...validPlace,
      location: { type: 'Point', coordinates: [181, 31.78] },
      visitMinutes: 0,
    });
    await assert.rejects(invalid.validate(), error => error.name === 'ValidationError'
      && Boolean(error.errors['location.coordinates'])
      && Boolean(error.errors.visitMinutes));

    const valid = new Place(validPlace);
    await valid.validate();
    assert.equal(valid.slug, 'validation-place');
  } finally {
    await connection.close();
  }
});

test('unknown operational values stay explicit and invalid negative route metrics are rejected', async () => {
  const connection = mongoose.createConnection();
  try {
    const { Place, RouteEdge } = createModels(connection);
    const place = new Place(validPlace);
    await place.validate();
    assert.equal(place.costMinor, null);
    assert.equal(place.currency, null);
    assert.equal(place.openingHours, null);
    assert.equal(place.isLocal, null);

    const edge = new RouteEdge({
      key: 'invalid-edge',
      fromNodeId: new mongoose.Types.ObjectId(),
      toNodeId: new mongoose.Types.ObjectId(),
      walkMinutes: -1,
      distanceMeters: -2,
      geometry: null,
      stairs: null,
      accessibilityStatus: 'unknown',
      availability: 'unknown',
      sourceId: new mongoose.Types.ObjectId(),
      datasetVersion: 'demo-v1',
      dataMode: 'demo',
    });
    await assert.rejects(edge.validate(), error => error.name === 'ValidationError'
      && Boolean(error.errors.walkMinutes)
      && Boolean(error.errors.distanceMeters));
  } finally {
    await connection.close();
  }
});

test('Journey validation rejects invalid preferences and accepts an estimated planned journey', async () => {
  const connection = mongoose.createConnection();
  try {
    const { Journey } = createModels(connection);
    const invalid = new Journey({
      selectedDate: new Date('2026-09-12T00:00:00.000Z'),
      startLocation: 'Damascus Gate',
      availableHours: 0,
      budgetMinor: -1,
      preferredLanguage: 'ar',
      interests: [],
      accessibilityRequirements: [],
      pace: 'rushed',
      selectedPlaces: [],
      orderedStops: [],
      estimatedTotalDurationMinutes: 0,
      estimatedWalkingTravelMinutes: 0,
      estimatedCostMinor: 0,
      status: 'saved',
    });
    await assert.rejects(invalid.validate(), error => error.name === 'ValidationError'
      && Boolean(error.errors.availableHours)
      && Boolean(error.errors.budgetMinor)
      && Boolean(error.errors.interests)
      && Boolean(error.errors.pace));

    const valid = new Journey({
      sessionId: 'session-1',
      selectedDate: new Date('2026-09-12T00:00:00.000Z'),
      startLocation: 'Damascus Gate',
      availableHours: 2,
      budgetMinor: 1000,
      preferredLanguage: 'ar',
      interests: ['walking'],
      accessibilityRequirements: [],
      pace: 'balanced',
      selectedPlaces: [new mongoose.Types.ObjectId()],
      orderedStops: [{
        placeId: new mongoose.Types.ObjectId(),
        slug: 'validation-place',
        name: { ar: 'Ù…ÙƒØ§Ù†', en: 'Place' },
        category: 'landmark',
        interests: ['walking'],
        visitMinutesEstimate: 20,
        travelFromPreviousMinutesEstimate: 0,
        costMinorEstimate: null,
        estimateNotes: ['Visit duration is an estimate.'],
      }],
      estimatedTotalDurationMinutes: 20,
      estimatedWalkingTravelMinutes: 0,
      estimatedCostMinor: 0,
      status: 'planned',
    });
    await valid.validate();
    assert.equal(valid.estimatesAreApproximate, true);
    assert.equal(valid.dayLabel, null);
    assert.equal(valid.journeyTitle, null);
  } finally {
    await connection.close();
  }
});

test('Trip validation requires identity and one referenced Journey per day', async () => {
  const connection = mongoose.createConnection();
  try {
    const { Trip } = createModels(connection);
    const base = {
      sessionId: 'trip-guest', arrivalDate: new Date('2026-09-22T00:00:00.000Z'), numberOfDays: 2, nights: 1,
      totalBudgetMinor: 180000, currency: 'ILS', planningMode: 'automatic', interests: ['history'], dailyPreferences: [],
      availableHoursPerDay: 6, pace: 'balanced', startLocation: 'Damascus Gate', preferredLanguage: 'ar',
      hotelRecommendation: null, restaurantRecommendations: [],
      days: [1, 2].map(day => ({ day, date: new Date(`2026-09-${21 + day}T00:00:00.000Z`), theme: 'History', interests: ['history'], journeyId: new mongoose.Types.ObjectId() })),
      budgetSummary: { totalBudgetMinor: 180000, estimatedAccommodationCostMinor: null, estimatedFoodCostMinor: null, estimatedAttractionCostMinor: 0, estimatedTripCostMinor: null, remainingBudgetMinor: null, hasUnknownCosts: true, unknownCostCategories: ['accommodation', 'food'] },
      plannerSource: 'rules', warnings: [],
    };
    const valid = new Trip({ ...base, journeyIds: base.days.map(day => day.journeyId) });
    await valid.validate();
    const invalid = new Trip({ ...base, sessionId: null, days: base.days.slice(0, 1), journeyIds: [] });
    await assert.rejects(invalid.validate(), error => error.name === 'ValidationError' && Boolean(error.errors.sessionId) && Boolean(error.errors.days));
  } finally {
    await connection.close();
  }
});
