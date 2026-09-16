import { JOURNEY_PACES, PLACE_CATEGORIES, PLACE_INTERESTS, CONTENT_LANGUAGES } from '../models/constants.js';

const PACE_MULTIPLIER = Object.freeze({ relaxed: 1.25, balanced: 1, intensive: 0.8 });
const DEFAULT_TRAVEL_MINUTES = 10;

export class JourneyValidationError extends Error {
  constructor(errors) {
    super('Invalid journey preferences');
    this.name = 'JourneyValidationError';
    this.errors = errors;
  }
}

function asArray(value) {
  return Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()).map(item => item.trim()) : [];
}

function unique(values) {
  return [...new Set(values)];
}

function normalizeCoordinateObject(value) {
  if (!value || typeof value !== 'object') return null;
  const longitude = Number(value.longitude);
  const latitude = Number(value.latitude);
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return null;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return null;
  return { type: 'Point', coordinates: [longitude, latitude] };
}

export function normalizeJourneyPreferences(input = {}) {
  const errors = [];
  const interests = unique(asArray(input.interests));
  const categories = unique(asArray(input.categories));
  const accessibilityRequirements = unique(asArray(input.accessibilityRequirements));
  const availableHours = Number(input.availableHours);
  const budgetMinor = input.budgetMinor === undefined ? Math.round(Number(input.budget ?? 0) * 100) : Number(input.budgetMinor);
  const pace = typeof input.pace === 'string' ? input.pace : 'balanced';
  const preferredLanguage = typeof input.preferredLanguage === 'string' ? input.preferredLanguage : 'ar';
  const selectedDate = input.selectedDate ? new Date(input.selectedDate) : null;
  const startLocation = typeof input.startLocation === 'string' ? input.startLocation.trim() : '';
  const startCoordinates = normalizeCoordinateObject(input.startCoordinates);
  const destinationCoordinates = normalizeCoordinateObject(input.destinationCoordinates);
  const datasetVersion = typeof input.datasetVersion === 'string' && input.datasetVersion.trim()
    ? input.datasetVersion.trim()
    : null;

  if (!selectedDate || Number.isNaN(selectedDate.getTime())) errors.push({ field: 'selectedDate', message: 'selectedDate must be a valid date' });
  if (!startLocation) errors.push({ field: 'startLocation', message: 'startLocation is required' });
  if (!Number.isFinite(availableHours) || availableHours <= 0 || availableHours > 24) errors.push({ field: 'availableHours', message: 'availableHours must be greater than 0 and no more than 24' });
  if (!Number.isInteger(budgetMinor) || budgetMinor < 0) errors.push({ field: 'budget', message: 'budget must be a non-negative amount' });
  if (!CONTENT_LANGUAGES.includes(preferredLanguage)) errors.push({ field: 'preferredLanguage', message: 'preferredLanguage is invalid' });
  if (!JOURNEY_PACES.includes(pace)) errors.push({ field: 'pace', message: 'pace must be relaxed, balanced, or intensive' });
  if (!interests.length && !categories.length) errors.push({ field: 'interests', message: 'Choose at least one interest or category' });
  if (input.startCoordinates && !startCoordinates) errors.push({ field: 'startCoordinates', message: 'startCoordinates must include valid longitude and latitude' });
  if (input.destinationCoordinates && !destinationCoordinates) errors.push({ field: 'destinationCoordinates', message: 'destinationCoordinates must include valid longitude and latitude' });
  for (const interest of interests) if (!PLACE_INTERESTS.includes(interest)) errors.push({ field: 'interests', message: `Unknown interest: ${interest}` });
  for (const category of categories) if (!PLACE_CATEGORIES.includes(category)) errors.push({ field: 'categories', message: `Unknown category: ${category}` });

  if (errors.length) throw new JourneyValidationError(errors);
  return {
    userId: input.userId || null,
    sessionId: input.sessionId || null,
    selectedDate,
    startLocation,
    startCoordinates,
    destinationCoordinates,
    datasetVersion,
    availableHours,
    budgetMinor,
    currency: typeof input.currency === 'string' ? input.currency.toUpperCase() : 'ILS',
    preferredLanguage,
    interests,
    categories,
    accessibilityRequirements,
    pace,
  };
}

function id(value) {
  return value == null ? null : String(value);
}

function matchesPreferences(place, preferences) {
  const categoryMatch = preferences.categories.length === 0 || preferences.categories.includes(place.category);
  const interestMatch = preferences.interests.length === 0 || place.interests?.some(interest => preferences.interests.includes(interest));
  return categoryMatch && interestMatch;
}

function isOpenForDate(place, selectedDate, warnings) {
  if (!place.openingHours) {
    warnings.add(`Opening hours are unknown for ${place.slug}; treated as available with an estimate.`);
    return true;
  }
  const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const dayValue = place.openingHours[dayNames[selectedDate.getDay()]];
  if (dayValue === undefined || dayValue === null || dayValue === 'unknown') {
    warnings.add(`Opening hours are incomplete for ${place.slug}; treated as available with an estimate.`);
    return true;
  }
  if (dayValue === 'closed' || dayValue.open === false) return false;
  return true;
}

function meetsAccessibility(place, preferences, warnings) {
  if (!preferences.accessibilityRequirements.length) return true;
  const needsStepFree = preferences.accessibilityRequirements.includes('step_free') || preferences.accessibilityRequirements.includes('wheelchair');
  if (!needsStepFree) {
    warnings.add('Some accessibility requirements are not represented in the current dataset.');
    return true;
  }
  if (place.accessibilityStatus === 'verified_accessible') return true;
  if (place.accessibilityStatus === 'verified_not_accessible') return false;
  warnings.add(`Accessibility is unknown for ${place.slug}; it was excluded for this requirement.`);
  return false;
}

function estimateVisitMinutes(place, pace) {
  return Math.max(5, Math.ceil((place.visitMinutes || 15) * PACE_MULTIPLIER[pace]));
}

function edgeKey(fromPlaceId, toPlaceId) {
  return `${fromPlaceId}->${toPlaceId}`;
}

function buildTravelLookup(routeEdges = []) {
  const lookup = new Map();
  for (const edge of routeEdges) {
    const from = id(edge.fromPlaceId);
    const to = id(edge.toPlaceId);
    if (!from || !to) continue;
    lookup.set(edgeKey(from, to), edge.walkMinutes);
    lookup.set(edgeKey(to, from), edge.walkMinutes);
  }
  return lookup;
}

function travelMinutes(fromPlace, toPlace, lookup, warnings) {
  if (!fromPlace) return 0;
  const known = lookup.get(edgeKey(id(fromPlace.id ?? fromPlace._id), id(toPlace.id ?? toPlace._id)));
  if (Number.isInteger(known)) return known;
  warnings.add(`Travel time between ${fromPlace.slug} and ${toPlace.slug} is estimated because route data is missing.`);
  return DEFAULT_TRAVEL_MINUTES;
}

function scorePlace(place, preferences) {
  const interestScore = (place.interests || []).filter(interest => preferences.interests.includes(interest)).length;
  const categoryScore = preferences.categories.includes(place.category) ? 1 : 0;
  return categoryScore * 3 + interestScore;
}

function orderPlaces(places, routeLookup, warnings, preferences) {
  if (places.length && places.every(place => Number.isInteger(place.routeOrder))) {
    return [...places].sort((a, b) => a.routeOrder - b.routeOrder);
  }
  const remaining = [...places].sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
  const ordered = [];
  while (remaining.length) {
    if (!ordered.length) {
      ordered.push(remaining.shift());
      continue;
    }
    const previous = ordered[ordered.length - 1];
    let bestIndex = 0;
    let bestTravel = Number.POSITIVE_INFINITY;
    for (let index = 0; index < remaining.length; index += 1) {
      const candidateTravel = travelMinutes(previous, remaining[index], routeLookup, warnings);
      if (candidateTravel < bestTravel || (candidateTravel === bestTravel && remaining[index].slug.localeCompare(remaining[bestIndex].slug) < 0)) {
        bestTravel = candidateTravel;
        bestIndex = index;
      }
    }
    ordered.push(remaining.splice(bestIndex, 1)[0]);
  }
  return ordered.sort((a, b) => {
    if (preferences.pace === 'intensive') return 0;
    return 0;
  });
}

export function planJourney(preferencesInput, { places = [], routeEdges = [] } = {}) {
  const preferences = normalizeJourneyPreferences(preferencesInput);
  const warnings = new Set();
  const unmetPreferences = new Set();
  const budgetLimit = preferences.budgetMinor;
  const timeLimit = Math.floor(preferences.availableHours * 60);
  const routeLookup = buildTravelLookup(routeEdges);

  const matched = places
    .filter(place => matchesPreferences(place, preferences))
    .filter(place => {
      if (!isOpenForDate(place, preferences.selectedDate, warnings)) {
        unmetPreferences.add(`Closed on the selected date: ${place.slug}`);
        return false;
      }
      return true;
    })
    .filter(place => {
      const ok = meetsAccessibility(place, preferences, warnings);
      if (!ok) unmetPreferences.add(`Accessibility requirement not met: ${place.slug}`);
      return ok;
    })
    .map(place => ({ ...place, score: scorePlace(place, preferences), visitMinutesEstimate: estimateVisitMinutes(place, preferences.pace) }));

  if (!matched.length) warnings.add('No places matched the selected preferences.');
  const orderedCandidates = orderPlaces(matched, routeLookup, warnings, preferences);
  const orderedStops = [];
  let totalMinutes = 0;
  let travelMinutesTotal = 0;
  let costTotal = 0;
  let previous = null;

  for (const place of orderedCandidates) {
    const travel = travelMinutes(previous, place, routeLookup, warnings);
    const cost = Number.isInteger(place.costMinor) ? place.costMinor : 0;
    const wouldTime = totalMinutes + travel + place.visitMinutesEstimate;
    const wouldCost = costTotal + cost;
    if (wouldTime > timeLimit) {
      unmetPreferences.add(`Not enough available time for ${place.slug}`);
      continue;
    }
    if (wouldCost > budgetLimit) {
      unmetPreferences.add(`Budget limit excludes ${place.slug}`);
      continue;
    }
    orderedStops.push({
      placeId: id(place.id ?? place._id),
      slug: place.slug,
      name: place.name,
      description: place.description || null,
      detailedDescription: place.detailedDescription || null,
      location: place.location || null,
      category: place.category,
      interests: place.interests || [],
      visitMinutesEstimate: place.visitMinutesEstimate,
      travelFromPreviousMinutesEstimate: travel,
      costMinorEstimate: Number.isInteger(place.costMinor) ? place.costMinor : null,
      estimateNotes: [
        'Visit duration is an estimate.',
        ...(Number.isInteger(place.costMinor) ? [] : ['Cost is unknown and counted as 0 in the estimate.']),
      ],
    });
    totalMinutes = wouldTime;
    travelMinutesTotal += travel;
    costTotal = wouldCost;
    previous = place;
  }

  if (!orderedStops.length && matched.length) warnings.add('Preferences matched places, but time or budget constraints prevented adding a stop.');
  if (unmetPreferences.size) warnings.add('Some preferences could not be fully satisfied.');

  return {
    preferences,
    selectedPlaces: orderedStops.map(stop => stop.placeId),
    orderedStops,
    estimatedTotalDurationMinutes: totalMinutes,
    estimatedWalkingTravelMinutes: travelMinutesTotal,
    estimatedCostMinor: costTotal,
    estimatesAreApproximate: true,
    distanceMeters: null,
    durationSeconds: null,
    geometry: null,
    routeSource: 'static-estimate',
    routeUpdatedAt: null,
    warnings: [...warnings],
    unmetPreferences: [...unmetPreferences],
  };
}
