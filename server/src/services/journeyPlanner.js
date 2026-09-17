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

function coordinatesOf(value) {
  const coordinates = value?.location?.coordinates || value?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const [longitude, latitude] = coordinates.map(Number);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  return [longitude, latitude];
}

function straightLineMeters(from, to) {
  const fromCoordinates = coordinatesOf(from);
  const toCoordinates = coordinatesOf(to);
  if (!fromCoordinates || !toCoordinates) return null;
  const radians = value => value * Math.PI / 180;
  const [fromLongitude, fromLatitude] = fromCoordinates;
  const [toLongitude, toLatitude] = toCoordinates;
  const latitudeDelta = radians(toLatitude - fromLatitude);
  const longitudeDelta = radians(toLongitude - fromLongitude);
  const a = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(radians(fromLatitude)) * Math.cos(radians(toLatitude))
    * Math.sin(longitudeDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function travelMinutes(fromPlace, toPlace, lookup, warnings) {
  if (!fromPlace) return 0;
  const fromId = id(fromPlace.id ?? fromPlace._id);
  const toId = id(toPlace.id ?? toPlace._id);
  const known = fromId && toId ? lookup.get(edgeKey(fromId, toId)) : null;
  if (Number.isInteger(known)) return known;

  const distance = straightLineMeters(fromPlace, toPlace);
  if (Number.isFinite(distance)) {
    const fromLabel = fromPlace.slug || 'the selected start';
    const toLabel = toPlace.slug || 'the selected destination';
    warnings.add(`Travel time between ${fromLabel} and ${toLabel} is estimated from coordinates because route data is missing.`);
    return Math.max(1, Math.ceil(distance / 70));
  }

  warnings.add(`Travel time between ${fromPlace.slug || 'the selected start'} and ${toPlace.slug || 'the next stop'} is estimated because route data is missing.`);
  return DEFAULT_TRAVEL_MINUTES;
}

function scorePlace(place, preferences) {
  const interestScore = (place.interests || []).filter(interest => preferences.interests.includes(interest)).length;
  const categoryScore = preferences.categories.includes(place.category) ? 1 : 0;
  return categoryScore * 3 + interestScore;
}

function coordinateRouteCost(places, start, destination) {
  const points = [start, ...places, destination].filter(Boolean);
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const distance = straightLineMeters(points[index - 1], points[index]);
    if (!Number.isFinite(distance)) return Number.POSITIVE_INFINITY;
    total += distance;
  }
  return total;
}

function orderBySelectedEndpoints(places, start, destination) {
  const remaining = [...places].sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
  const ordered = [];
  let current = start;

  while (remaining.length) {
    let bestIndex = 0;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let index = 0; index < remaining.length; index += 1) {
      const distance = straightLineMeters(current, remaining[index]);
      if (distance < bestDistance || (distance === bestDistance && remaining[index].slug.localeCompare(remaining[bestIndex].slug) < 0)) {
        bestDistance = distance;
        bestIndex = index;
      }
    }
    current = remaining[bestIndex];
    ordered.push(remaining.splice(bestIndex, 1)[0]);
  }

  // Improve the nearest-neighbour result while keeping the selected start and
  // destination fixed. This prevents a stop near the finish being visited early.
  let improved = true;
  while (improved) {
    improved = false;
    const currentCost = coordinateRouteCost(ordered, start, destination);
    for (let left = 0; left < ordered.length - 1 && !improved; left += 1) {
      for (let right = left + 1; right < ordered.length; right += 1) {
        const candidate = [
          ...ordered.slice(0, left),
          ...ordered.slice(left, right + 1).reverse(),
          ...ordered.slice(right + 1),
        ];
        if (coordinateRouteCost(candidate, start, destination) + 0.5 < currentCost) {
          ordered.splice(0, ordered.length, ...candidate);
          improved = true;
          break;
        }
      }
    }
  }
  return ordered;
}

function orderPlaces(places, routeLookup, warnings, preferences) {
  const start = preferences.startCoordinates;
  const destination = preferences.destinationCoordinates;
  const canUseSelectedEndpoints = start
    && destination
    && places.every(place => coordinatesOf(place));

  if (canUseSelectedEndpoints) {
    return orderBySelectedEndpoints(places, start, destination);
  }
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
  return ordered;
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
  let previous = preferences.startCoordinates;
  const destination = preferences.destinationCoordinates;

  for (const place of orderedCandidates) {
    const travel = travelMinutes(previous, place, routeLookup, warnings);
    const cost = Number.isInteger(place.costMinor) ? place.costMinor : 0;
    const wouldTime = totalMinutes + travel + place.visitMinutesEstimate;
    const destinationTravel = destination ? travelMinutes(place, destination, routeLookup, warnings) : 0;
    const wouldCost = costTotal + cost;
    if (wouldTime + destinationTravel > timeLimit) {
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

  if (orderedStops.length && destination) {
    const destinationTravel = travelMinutes(previous, destination, routeLookup, warnings);
    totalMinutes += destinationTravel;
    travelMinutesTotal += destinationTravel;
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
