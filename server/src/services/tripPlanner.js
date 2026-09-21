import { CONTENT_LANGUAGES, JOURNEY_PACES, PLACE_INTERESTS, TRIP_PLANNING_MODES } from '../models/constants.js';
import { planJourney } from './journeyPlanner.js';
import { validateAiTripPlan } from './aiRecommendationService.js';

const THEME_GROUPS = Object.freeze([
  { name: 'History & Architecture', interests: ['history', 'architecture', 'landmark', 'culture'] },
  { name: 'Sacred Jerusalem', interests: ['islamic', 'christian', 'jewish', 'spirituality', 'history'] },
  { name: 'Markets, Crafts & Food', interests: ['markets', 'crafts', 'food', 'culture'] },
  { name: 'Culture & Hidden Jerusalem', interests: ['culture', 'hidden', 'walking', 'photography'] },
]);

export class TripValidationError extends Error {
  constructor(errors) {
    super('Invalid trip preferences');
    this.name = 'TripValidationError';
    this.errors = errors;
  }
}

function uniqueStrings(value) {
  return [...new Set((Array.isArray(value) ? value : []).filter(item => typeof item === 'string' && item.trim()).map(item => item.trim()))];
}

function coordinates(value) {
  if (!value || typeof value !== 'object') return null;
  const longitude = Number(value.longitude);
  const latitude = Number(value.latitude);
  return Number.isFinite(longitude) && longitude >= -180 && longitude <= 180
    && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90
    ? { type: 'Point', coordinates: [longitude, latitude] }
    : null;
}

export function normalizeTripPreferences(input = {}) {
  const errors = [];
  const days = Number(input.days);
  const totalBudgetMinor = Number(input.totalBudgetMinor);
  const availableHoursPerDay = Number(input.availableHoursPerDay);
  const arrivalDate = input.arrivalDate ? new Date(`${input.arrivalDate}T00:00:00.000Z`) : null;
  const mode = typeof input.mode === 'string' ? input.mode : 'automatic';
  const interests = uniqueStrings(input.interests);
  const pace = typeof input.pace === 'string' ? input.pace : 'balanced';
  const preferredLanguage = typeof input.preferredLanguage === 'string' ? input.preferredLanguage : 'ar';
  const startCoordinates = coordinates(input.startCoordinates);
  const startLocation = typeof input.startLocation === 'string' && input.startLocation.trim() ? input.startLocation.trim() : 'Damascus Gate';
  const currency = typeof input.currency === 'string' ? input.currency.toUpperCase() : 'ILS';

  if (!Number.isInteger(days) || days < 1 || days > 10) errors.push({ field: 'days', message: 'days must be an integer from 1 to 10' });
  if (!arrivalDate || Number.isNaN(arrivalDate.getTime())) errors.push({ field: 'arrivalDate', message: 'arrivalDate must be a valid date' });
  if (!Number.isInteger(totalBudgetMinor) || totalBudgetMinor <= 0) errors.push({ field: 'totalBudgetMinor', message: 'totalBudgetMinor must be a positive integer' });
  if (!Number.isFinite(availableHoursPerDay) || availableHoursPerDay < 0.5 || availableHoursPerDay > 24) errors.push({ field: 'availableHoursPerDay', message: 'availableHoursPerDay must be between 0.5 and 24' });
  if (!TRIP_PLANNING_MODES.includes(mode)) errors.push({ field: 'mode', message: 'mode must be automatic or custom' });
  if (!JOURNEY_PACES.includes(pace)) errors.push({ field: 'pace', message: 'pace must be relaxed, balanced, or intensive' });
  if (!CONTENT_LANGUAGES.includes(preferredLanguage)) errors.push({ field: 'preferredLanguage', message: 'preferredLanguage is invalid' });
  if (currency !== 'ILS') errors.push({ field: 'currency', message: 'Only ILS is currently supported' });
  if (input.startCoordinates && !startCoordinates) errors.push({ field: 'startCoordinates', message: 'startCoordinates must include valid longitude and latitude' });
  interests.forEach(interest => { if (!PLACE_INTERESTS.includes(interest)) errors.push({ field: 'interests', message: `Unknown interest: ${interest}` }); });

  const customDays = Array.isArray(input.customDays) ? input.customDays.map(item => ({ day: Number(item?.day), interests: uniqueStrings(item?.interests) })) : [];
  if (mode === 'automatic' && !interests.length) errors.push({ field: 'interests', message: 'Choose at least one interest' });
  if (mode === 'custom') {
    if (customDays.length !== days) errors.push({ field: 'customDays', message: 'Custom mode requires preferences for every day' });
    customDays.forEach((item, index) => {
      if (item.day !== index + 1 || !item.interests.length) errors.push({ field: 'customDays', message: `Day ${index + 1} requires interests` });
      item.interests.forEach(interest => { if (!PLACE_INTERESTS.includes(interest)) errors.push({ field: 'customDays', message: `Unknown interest: ${interest}` }); });
    });
  }
  if (errors.length) throw new TripValidationError(errors);
  return {
    userId: input.userId || null,
    sessionId: input.sessionId || null,
    days,
    arrivalDate,
    totalBudgetMinor,
    currency,
    availableHoursPerDay,
    mode,
    interests: mode === 'custom' ? uniqueStrings(customDays.flatMap(day => day.interests)) : interests,
    customDays,
    pace,
    preferredLanguage,
    startLocation,
    startCoordinates,
  };
}

function distanceMeters(a, b) {
  const from = a?.coordinates;
  const to = b?.coordinates;
  if (!Array.isArray(from) || !Array.isArray(to)) return Number.POSITIVE_INFINITY;
  const radians = value => value * Math.PI / 180;
  const dLat = radians(to[1] - from[1]);
  const dLon = radians(to[0] - from[0]);
  const p = Math.sin(dLat / 2) ** 2 + Math.cos(radians(from[1])) * Math.cos(radians(to[1])) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(p), Math.sqrt(1 - p));
}

function themeFor(interests, index) {
  const matching = THEME_GROUPS.filter(group => group.interests.some(interest => interests.includes(interest)));
  const group = matching[index % Math.max(matching.length, 1)];
  return group ? { theme: group.name, interests: [...new Set(interests.filter(interest => group.interests.includes(interest)).concat(interests.length === 1 ? interests : []))] } : { theme: 'Jerusalem Highlights', interests };
}

function rulesDays(preferences) {
  return Array.from({ length: preferences.days }, (_, index) => {
    if (preferences.mode === 'custom') {
      const interests = preferences.customDays[index].interests;
      return { day: index + 1, ...themeFor(interests, index), interests };
    }
    return { day: index + 1, ...themeFor(preferences.interests, index) };
  });
}

async function attachRoute(plan, routeService) {
  const start = plan.preferences.startCoordinates?.coordinates;
  const stops = plan.orderedStops.map(stop => stop.location?.coordinates).filter(Boolean);
  if (!start || !stops.length || !routeService?.getDirections) return plan;
  try {
    const route = await routeService.getDirections({ start, end: stops.at(-1), waypoints: stops.slice(0, -1), profile: 'foot-walking' });
    const walking = Math.max(0, Math.round(route.durationSeconds / 60));
    return {
      ...plan,
      estimatedWalkingTravelMinutes: walking,
      estimatedTotalDurationMinutes: walking + plan.orderedStops.reduce((sum, stop) => sum + stop.visitMinutesEstimate, 0),
      distanceMeters: Math.round(route.distanceMeters),
      durationSeconds: Math.round(route.durationSeconds),
      geometry: route.geometry,
      routeSource: route.source,
      routeUpdatedAt: new Date(),
      estimatesAreApproximate: false,
    };
  } catch {
    return { ...plan, warnings: [...new Set([...plan.warnings, 'Live route unavailable; showing an estimated route.'])] };
  }
}

function recommendation(place, averageDistanceMeters, explanation, multiplier = 1) {
  const known = Number.isInteger(place.costMinor);
  return {
    placeId: String(place.id),
    name: place.name,
    location: place.location,
    costMinorEstimate: known ? place.costMinor * multiplier : null,
    costKnown: known,
    averageDistanceMeters: Number.isFinite(averageDistanceMeters) ? Math.round(averageDistanceMeters) : null,
    explanation,
  };
}

function selectHotel(hotels, stops, nights, totalBudgetMinor) {
  if (!hotels.length) return null;
  const accommodationBudget = Math.round(totalBudgetMinor * 0.4);
  const ranked = hotels.map(hotel => {
    const distances = stops.map(stop => distanceMeters(hotel.location, stop.location)).filter(Number.isFinite);
    const average = distances.length ? distances.reduce((sum, value) => sum + value, 0) / distances.length : Number.POSITIVE_INFINITY;
    const stayCost = Number.isInteger(hotel.costMinor) ? hotel.costMinor * nights : null;
    const overBudget = stayCost === null ? 0 : Math.max(0, stayCost - accommodationBudget);
    return { hotel, average, stayCost, score: average + overBudget * 2 };
  }).sort((a, b) => a.score - b.score || (b.hotel.rating || 0) - (a.hotel.rating || 0) || a.hotel.slug.localeCompare(b.hotel.slug));
  const selected = ranked[0];
  return recommendation(selected.hotel, selected.average, 'Selected for its strong proximity to the majority of your planned stops.', nights);
}

function selectRestaurants(restaurants, journeyPlans, totalBudgetMinor) {
  const used = new Set();
  const dailyFoodBudget = Math.round(totalBudgetMinor * 0.25 / Math.max(journeyPlans.length, 1));
  return journeyPlans.flatMap((plan, index) => {
    if (!plan.orderedStops.length || !restaurants.length) return [];
    const anchor = plan.orderedStops[Math.floor(plan.orderedStops.length / 2)].location;
    const available = restaurants.filter(place => !used.has(String(place.id)));
    const pool = available.length ? available : restaurants;
    const selected = [...pool].sort((a, b) => {
      const aOver = Number.isInteger(a.costMinor) ? Math.max(0, a.costMinor - dailyFoodBudget) : 0;
      const bOver = Number.isInteger(b.costMinor) ? Math.max(0, b.costMinor - dailyFoodBudget) : 0;
      return aOver - bOver || distanceMeters(a.location, anchor) - distanceMeters(b.location, anchor) || a.slug.localeCompare(b.slug);
    })[0];
    used.add(String(selected.id));
    return [{ day: index + 1, recommendation: recommendation(selected, distanceMeters(selected.location, anchor), 'Selected from the validated catalog near this day’s route.') }];
  });
}

function budgetSummary(preferences, hotel, restaurants, journeys) {
  const attraction = journeys.reduce((sum, plan) => sum + plan.estimatedCostMinor, 0);
  const accommodation = hotel?.costKnown ? hotel.costMinorEstimate : null;
  const restaurantCosts = restaurants.map(item => item.recommendation);
  const foodKnown = restaurantCosts.length === preferences.days && restaurantCosts.every(item => item.costKnown);
  const food = foodKnown ? restaurantCosts.reduce((sum, item) => sum + item.costMinorEstimate, 0) : null;
  const unknown = [];
  if (preferences.days > 1 && accommodation === null) unknown.push('accommodation');
  if (!foodKnown) unknown.push('food');
  const knownTotal = attraction + (accommodation || 0) + (food || 0);
  return {
    totalBudgetMinor: preferences.totalBudgetMinor,
    estimatedAccommodationCostMinor: accommodation,
    estimatedFoodCostMinor: food,
    estimatedAttractionCostMinor: attraction,
    estimatedTripCostMinor: unknown.length ? null : knownTotal,
    remainingBudgetMinor: unknown.length ? null : preferences.totalBudgetMinor - knownTotal,
    hasUnknownCosts: unknown.length > 0,
    unknownCostCategories: unknown,
  };
}

export async function planTrip(input, planningData, { aiRecommendationService = null, routeService = null } = {}) {
  const preferences = normalizeTripPreferences(input);
  const attractions = planningData.places.filter(place => (place.placeType || 'attraction') === 'attraction');
  const hotels = planningData.places.filter(place => place.placeType === 'hotel');
  const restaurants = planningData.places.filter(place => place.placeType === 'restaurant');
  const warnings = [];
  let dayDefinitions = rulesDays(preferences);
  let plannerSource = 'rules';
  const aiResponse = await aiRecommendationService?.planTrip?.({ preferences, candidates: attractions }) || { source: 'rules', warnings: [] };
  warnings.push(...(aiResponse.warnings || []));
  if (aiResponse.source === 'ai') {
    const validated = validateAiTripPlan(aiResponse.result, attractions, preferences.days);
    if (validated.valid) {
      plannerSource = 'ai';
      dayDefinitions = validated.days.map((day, index) => ({ ...day, interests: day.interests.filter(value => PLACE_INTERESTS.includes(value)).length ? day.interests.filter(value => PLACE_INTERESTS.includes(value)) : rulesDays(preferences)[index].interests }));
      warnings.push(...validated.warnings);
    } else {
      warnings.push(...validated.warnings, 'AI trip plan was rejected; deterministic planning was used.');
    }
  }
  dayDefinitions = dayDefinitions.map((definition, index) => ({
    ...definition,
    dayLabel: `Day ${index + 1}`,
    journeyTitle: `Day ${index + 1} — ${definition.theme}`,
  }));

  const used = new Set();
  const journeyPlans = [];
  const attractionBudgetPerDay = Math.floor(preferences.totalBudgetMinor * 0.35 / preferences.days);
  for (let index = 0; index < preferences.days; index += 1) {
    const definition = dayDefinitions[index];
    const remainingDays = preferences.days - index;
    const compatible = attractions.filter(place => !used.has(String(place.id)) && place.interests?.some(interest => definition.interests.includes(interest)));
    const rulesCandidateIds = compatible
      .slice(0, Math.max(1, Math.ceil(compatible.length / remainingDays)))
      .map(place => String(place.id));
    const availableIds = (definition.placeIds || rulesCandidateIds).filter(placeId => !used.has(String(placeId)));
    const selectedDate = new Date(preferences.arrivalDate);
    selectedDate.setUTCDate(selectedDate.getUTCDate() + index);
    let plan = planJourney({
      userId: preferences.userId,
      sessionId: preferences.sessionId,
      selectedDate,
      startLocation: preferences.startLocation,
      startCoordinates: preferences.startCoordinates ? { longitude: preferences.startCoordinates.coordinates[0], latitude: preferences.startCoordinates.coordinates[1] } : undefined,
      datasetVersion: null,
      availableHours: preferences.availableHoursPerDay,
      budgetMinor: attractionBudgetPerDay,
      currency: preferences.currency,
      preferredLanguage: preferences.preferredLanguage,
      interests: definition.interests,
      accessibilityRequirements: [],
      pace: preferences.pace,
    }, planningData, { candidatePlaceIds: availableIds, prioritizedPlaceIds: definition.placeIds || [] });
    plan.orderedStops.forEach(stop => used.add(String(stop.placeId)));
    plan = await attachRoute(plan, routeService);
    journeyPlans.push({
      ...plan,
      dayLabel: definition.dayLabel,
      journeyTitle: definition.journeyTitle,
      recommendationSource: plannerSource,
      recommendationReason: aiResponse.result?.reason || null,
      recommendationWarnings: warnings,
    });
  }
  const allStops = journeyPlans.flatMap(plan => plan.orderedStops);
  const hotelRecommendation = selectHotel(hotels, allStops, Math.max(preferences.days - 1, 0), preferences.totalBudgetMinor);
  if (!hotelRecommendation) warnings.push('No hotel is available in the validated catalog; the daily trip plan is still complete.');
  const restaurantRecommendations = selectRestaurants(restaurants, journeyPlans, preferences.totalBudgetMinor);
  if (restaurantRecommendations.length < preferences.days) warnings.push('A validated restaurant could not be matched to every day.');
  const summary = budgetSummary(preferences, hotelRecommendation, restaurantRecommendations, journeyPlans);
  if (summary.hasUnknownCosts) warnings.push(`Some catalog prices are unknown: ${summary.unknownCostCategories.join(', ')}.`);
  if (summary.remainingBudgetMinor !== null && summary.remainingBudgetMinor < 0) warnings.push('The estimated trip cost exceeds the total budget.');
  return {
    preferences,
    dayDefinitions,
    journeyPlans,
    hotelRecommendation,
    restaurantRecommendations,
    budgetSummary: summary,
    plannerSource,
    warnings: [...new Set(warnings)],
  };
}
