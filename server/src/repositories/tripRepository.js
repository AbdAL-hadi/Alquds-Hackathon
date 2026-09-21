import { presentJourney, presentJourneyPreview } from './journeyRepository.js';

function id(value) {
  return value == null ? null : String(value);
}

function presentRecommendation(value) {
  if (!value) return null;
  return { ...value, placeId: id(value.placeId), _id: undefined };
}

function presentTrip(trip, journeys = []) {
  const byId = new Map(journeys.map(journey => [id(journey._id), presentJourney(journey)]));
  return {
    id: id(trip._id),
    userId: trip.userId || null,
    sessionId: trip.sessionId || null,
    arrivalDate: trip.arrivalDate,
    numberOfDays: trip.numberOfDays,
    nights: trip.nights,
    totalBudgetMinor: trip.totalBudgetMinor,
    currency: trip.currency,
    planningMode: trip.planningMode,
    interests: trip.interests || [],
    dailyPreferences: trip.dailyPreferences || [],
    availableHoursPerDay: trip.availableHoursPerDay,
    pace: trip.pace,
    startLocation: trip.startLocation,
    startCoordinates: trip.startCoordinates || null,
    preferredLanguage: trip.preferredLanguage,
    hotelRecommendation: presentRecommendation(trip.hotelRecommendation),
    restaurantRecommendations: (trip.restaurantRecommendations || []).map(item => ({ day: item.day, recommendation: presentRecommendation(item.recommendation) })),
    days: (trip.days || []).map(day => ({
      day: day.day,
      dayLabel: day.dayLabel || `Day ${day.day}`,
      journeyTitle: day.journeyTitle || null,
      date: day.date,
      theme: day.theme,
      interests: day.interests || [],
      journeyId: id(day.journeyId),
      journey: byId.get(id(day.journeyId)) || null,
    })),
    journeyIds: (trip.journeyIds || []).map(id),
    budgetSummary: trip.budgetSummary,
    plannerSource: trip.plannerSource,
    warnings: trip.warnings || [],
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
  };
}

function ownership(identity = {}) {
  if (identity.userId) return { userId: identity.userId };
  if (identity.sessionId) return { sessionId: identity.sessionId };
  return { _id: null };
}

export function presentTripPreview(plan) {
  return {
    id: null,
    arrivalDate: plan.preferences.arrivalDate,
    numberOfDays: plan.preferences.days,
    nights: Math.max(plan.preferences.days - 1, 0),
    totalBudgetMinor: plan.preferences.totalBudgetMinor,
    currency: plan.preferences.currency,
    planningMode: plan.preferences.mode,
    interests: plan.preferences.interests,
    dailyPreferences: plan.preferences.customDays,
    hotelRecommendation: plan.hotelRecommendation,
    restaurantRecommendations: plan.restaurantRecommendations,
    days: plan.journeyPlans.map((journey, index) => ({
      day: index + 1,
      dayLabel: plan.dayDefinitions[index].dayLabel,
      journeyTitle: plan.dayDefinitions[index].journeyTitle,
      date: journey.preferences.selectedDate,
      theme: plan.dayDefinitions[index].theme,
      interests: plan.dayDefinitions[index].interests,
      journeyId: null,
      journey: presentJourneyPreview(journey),
    })),
    journeyIds: [],
    budgetSummary: plan.budgetSummary,
    plannerSource: plan.plannerSource,
    warnings: plan.warnings,
    status: 'preview',
  };
}

export function createTripRepository(models) {
  const { Trip, Journey } = models;
  return Object.freeze({
    async createFromPlan(plan, savedJourneys) {
      const journeyIds = savedJourneys.map(item => item.data.id);
      const trip = await Trip.create({
        userId: plan.preferences.userId,
        sessionId: plan.preferences.sessionId,
        arrivalDate: plan.preferences.arrivalDate,
        numberOfDays: plan.preferences.days,
        nights: Math.max(plan.preferences.days - 1, 0),
        totalBudgetMinor: plan.preferences.totalBudgetMinor,
        currency: plan.preferences.currency,
        planningMode: plan.preferences.mode,
        interests: plan.preferences.interests,
        dailyPreferences: plan.preferences.customDays,
        availableHoursPerDay: plan.preferences.availableHoursPerDay,
        pace: plan.preferences.pace,
        startLocation: plan.preferences.startLocation,
        startCoordinates: plan.preferences.startCoordinates,
        preferredLanguage: plan.preferences.preferredLanguage,
        hotelRecommendation: plan.hotelRecommendation,
        restaurantRecommendations: plan.restaurantRecommendations,
        days: plan.dayDefinitions.map((day, index) => ({ day: index + 1, dayLabel: day.dayLabel, journeyTitle: day.journeyTitle, date: plan.journeyPlans[index].preferences.selectedDate, theme: day.theme, interests: day.interests, journeyId: journeyIds[index] })),
        journeyIds,
        budgetSummary: plan.budgetSummary,
        plannerSource: plan.plannerSource,
        warnings: plan.warnings,
      });
      const journeys = await Journey.find({ _id: { $in: journeyIds } }).lean();
      return { data: presentTrip(trip.toObject(), journeys) };
    },
    async findById(tripId, identity) {
      const trip = await Trip.findOne({ _id: tripId, ...ownership(identity) }).lean();
      if (!trip) return null;
      const journeys = await Journey.find({ _id: { $in: trip.journeyIds } }).lean();
      return { data: presentTrip(trip, journeys) };
    },
    async listForIdentity(identity) {
      const trips = await Trip.find(ownership(identity)).sort({ createdAt: -1, _id: -1 }).lean();
      return {
        data: trips.map(trip => ({
          id: id(trip._id),
          arrivalDate: trip.arrivalDate,
          numberOfDays: trip.numberOfDays,
          nights: trip.nights,
          totalBudgetMinor: trip.totalBudgetMinor,
          currency: trip.currency,
          planningMode: trip.planningMode,
          plannerSource: trip.plannerSource,
          hotelName: trip.hotelRecommendation?.name || null,
          journeyIds: (trip.journeyIds || []).map(id),
          createdAt: trip.createdAt,
          updatedAt: trip.updatedAt,
        })),
        meta: { count: trips.length },
      };
    },
  });
}
