import { JOURNEY_PACES, PLACE_CATEGORIES, PLACE_INTERESTS, CONTENT_LANGUAGES } from '../models/constants.js';

const PACE_MULTIPLIER = Object.freeze({ relaxed: 1.25, balanced: 1, intensive: 0.8 });
const DEFAULT_TRAVEL_MINUTES = 10;
const THEME_INTERESTS = Object.freeze(['islamic', 'christian', 'jewish', 'markets', 'crafts', 'hidden', 'landmark']);
const WALKING_METERS_PER_MINUTE = 75;
const MAX_START_DISTANCE_FROM_CATALOG_METERS = 25000;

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
  const startTime = input.startTime ?? null;
  const startLocation = typeof input.startLocation === 'string' ? input.startLocation.trim() : '';
  const startCoordinates = normalizeCoordinateObject(input.startCoordinates);
  const destinationCoordinates = normalizeCoordinateObject(input.destinationCoordinates);
  const includeRestaurants = input.includeRestaurants === true;
  const includeHotels = input.includeHotels === true;
  const datasetVersion = typeof input.datasetVersion === 'string' && input.datasetVersion.trim()
    ? input.datasetVersion.trim()
    : null;

  if (!selectedDate || Number.isNaN(selectedDate.getTime())) errors.push({ field: 'selectedDate', message: 'selectedDate must be a valid date' });
  if (startTime !== null && (typeof startTime !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime))) errors.push({ field: 'startTime', message: 'startTime must be HH:mm' });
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
    startTime,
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
    includeRestaurants,
    includeHotels,
    pace,
  };
}

function id(value) {
  return value == null ? null : String(value);
}

function matchesPreferences(place, preferences) {
  if (place.placeType === 'restaurant' && !preferences.includeRestaurants) return false;
  if (place.placeType === 'hotel' && !preferences.includeHotels) return false;
  const categoryMatch = preferences.categories.length === 0 || preferences.categories.includes(place.category);
  const selectedThemeInterests = preferences.interests.filter(interest => THEME_INTERESTS.includes(interest));
  const themeMatch = selectedThemeInterests.length === 0 || place.interests?.some(interest => selectedThemeInterests.includes(interest));
  const interestMatch = preferences.interests.length === 0 || place.interests?.some(interest => preferences.interests.includes(interest));
  return categoryMatch && themeMatch && interestMatch;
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

function pointPairFromValue(value) {
  return Array.isArray(value?.coordinates)
    && value.coordinates.length === 2
    && value.coordinates.every(Number.isFinite)
    ? value.coordinates
    : null;
}

function pointPairFromPlace(place) {
  return pointPairFromValue(place?.location || place?.startCoordinates || place?.destinationCoordinates);
}

function haversineMeters(from, to) {
  if (!from || !to) return null;
  const earthRadius = 6371000;
  const radians = value => value * Math.PI / 180;
  const latitudeDelta = radians(to[1] - from[1]);
  const longitudeDelta = radians(to[0] - from[0]);
  const latitudeOne = radians(from[1]);
  const latitudeTwo = radians(to[1]);
  const arc = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(latitudeOne) * Math.cos(latitudeTwo) * Math.sin(longitudeDelta / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
}

function directWalkMinutes(fromPlace, toPlace) {
  const meters = haversineMeters(pointPairFromPlace(fromPlace), pointPairFromPlace(toPlace));
  return Number.isFinite(meters) ? Math.max(3, Math.round(meters / WALKING_METERS_PER_MINUTE)) : null;
}

function distanceToPoint(place, point) {
  const meters = haversineMeters(pointPairFromPlace(place), point);
  return Number.isFinite(meters) ? meters : Number.POSITIVE_INFINITY;
}

function startIsOutsideCatalog(startCoordinates, places) {
  const startPoint = pointPairFromValue(startCoordinates);
  if (!startPoint) return false;
  const nearestPlaceDistance = Math.min(
    ...places.map(place => distanceToPoint(place, startPoint)).filter(Number.isFinite),
  );
  return Number.isFinite(nearestPlaceDistance)
    && nearestPlaceDistance > MAX_START_DISTANCE_FROM_CATALOG_METERS;
}

function routePositionMetrics(place, startPoint, destinationPoint) {
  const point = pointPairFromPlace(place);
  if (!point || !startPoint || !destinationPoint) return null;
  const dx = destinationPoint[0] - startPoint[0];
  const dy = destinationPoint[1] - startPoint[1];
  const lengthSquared = dx ** 2 + dy ** 2;
  if (!lengthSquared) return null;
  const px = point[0] - startPoint[0];
  const py = point[1] - startPoint[1];
  const progress = (px * dx + py * dy) / lengthSquared;
  const clamped = Math.max(0, Math.min(1, progress));
  const closest = [startPoint[0] + dx * clamped, startPoint[1] + dy * clamped];
  return {
    progress,
    offRouteMeters: haversineMeters(point, closest) ?? Number.POSITIVE_INFINITY,
    startMeters: haversineMeters(startPoint, point) ?? Number.POSITIVE_INFINITY,
    destinationMeters: haversineMeters(point, destinationPoint) ?? Number.POSITIVE_INFINITY,
  };
}

function estimatedGeometry(preferences, orderedStops) {
  const coordinates = [
    pointPairFromValue(preferences.startCoordinates),
    ...orderedStops.map(stop => pointPairFromValue(stop.location)).filter(Boolean),
    pointPairFromValue(preferences.destinationCoordinates),
  ].filter(Boolean);
  if (coordinates.length < 2) return null;
  return { type: 'LineString', coordinates };
}

function geometryDistanceMeters(geometry) {
  if (!geometry?.coordinates?.length) return null;
  const total = geometry.coordinates.reduce((sum, coordinate, index, coordinates) => {
    if (index === 0) return 0;
    const meters = haversineMeters(coordinates[index - 1], coordinate);
    return sum + (Number.isFinite(meters) ? meters : 0);
  }, 0);
  return Math.round(total);
}

function destinationMatchesExistingPlace(places, destinationPoint) {
  return Boolean(destinationPoint && places.some(place => distanceToPoint(place, destinationPoint) < 80));
}

function routeCandidateRank(place, preferences, startPoint, destinationPoint) {
  const metrics = routePositionMetrics(place, startPoint, destinationPoint);
  if (!metrics) return Number.NEGATIVE_INFINITY;
  const outsideRoutePenalty = metrics.progress < -0.05 || metrics.progress > 1.05 ? 300 : 0;
  const marketPenalty = place.category === 'market' && !preferences.interests.some(interest => ['markets', 'crafts', 'food', 'culture'].includes(interest)) ? 180 : 0;
  return place.score * 50
    - metrics.offRouteMeters / 3
    - Math.abs(metrics.progress - 0.5) * 80
    - outsideRoutePenalty
    - marketPenalty;
}

function routeAwareCandidates(places, preferences) {
  const startPoint = pointPairFromValue(preferences.startCoordinates);
  const destinationPoint = pointPairFromValue(preferences.destinationCoordinates);
  if (!startPoint || !destinationPoint || destinationMatchesExistingPlace(places, destinationPoint) || places.length <= 3) return places;
  return [...places]
    .map(place => ({ ...place, routeCandidateRank: routeCandidateRank(place, preferences, startPoint, destinationPoint) }))
    .sort((a, b) => b.routeCandidateRank - a.routeCandidateRank || b.score - a.score || a.slug.localeCompare(b.slug))
    .slice(0, 3);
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
  const fromId = id(fromPlace.id ?? fromPlace._id);
  const toId = id(toPlace.id ?? toPlace._id);
  const known = fromId && toId ? lookup.get(edgeKey(fromId, toId)) : null;
  if (Number.isInteger(known)) return known;
  const direct = directWalkMinutes(fromPlace, toPlace);
  if (Number.isInteger(direct)) return direct;
  warnings.add(`Travel time between ${fromPlace.slug || 'start'} and ${toPlace.slug} is estimated because route data is missing.`);
  return DEFAULT_TRAVEL_MINUTES;
}

function scorePlace(place, preferences) {
  const placeInterests = place.interests || [];
  const exactInterestScore = placeInterests.filter(interest => preferences.interests.includes(interest)).length;
  const selectedThemeInterests = preferences.interests.filter(interest => THEME_INTERESTS.includes(interest));
  const themeScore = placeInterests.filter(interest => selectedThemeInterests.includes(interest)).length;
  const categoryScore = preferences.categories.includes(place.category) ? 1 : 0;
  return categoryScore * 8 + themeScore * 10 + exactInterestScore * 4;
}

function orderPlaces(places, routeLookup, warnings, preferences, { orderByStartDistance = false } = {}) {
  const destinationPoint = pointPairFromValue(preferences.destinationCoordinates);
  const startPoint = pointPairFromValue(preferences.startCoordinates);

  if (orderByStartDistance && startPoint) {
    return [...places].sort((a, b) => {
      const distanceDelta = distanceToPoint(a, startPoint) - distanceToPoint(b, startPoint);
      return distanceDelta || b.score - a.score || a.slug.localeCompare(b.slug);
    });
  }

  if (startPoint && destinationPoint) {
    return [...places]
      .map(place => ({ ...place, routeMetrics: routePositionMetrics(place, startPoint, destinationPoint) }))
      .sort((a, b) => {
        const aMetrics = a.routeMetrics;
        const bMetrics = b.routeMetrics;
        const aIsDestination = (aMetrics?.destinationMeters ?? Number.POSITIVE_INFINITY) < 80;
        const bIsDestination = (bMetrics?.destinationMeters ?? Number.POSITIVE_INFINITY) < 80;
        if (aIsDestination !== bIsDestination) return aIsDestination ? -1 : 1;
        const scoreDelta = b.score - a.score;
        if (Math.abs(scoreDelta) >= 8) return scoreDelta;
        const aProgress = Number.isFinite(aMetrics?.progress) ? aMetrics.progress : 2;
        const bProgress = Number.isFinite(bMetrics?.progress) ? bMetrics.progress : 2;
        const progressDelta = aProgress - bProgress;
        if (Math.abs(progressDelta) > 0.08) return progressDelta;
        const offRouteDelta = (aMetrics?.offRouteMeters ?? Number.POSITIVE_INFINITY) - (bMetrics?.offRouteMeters ?? Number.POSITIVE_INFINITY);
        if (Math.abs(offRouteDelta) > 80) return offRouteDelta;
        return scoreDelta || a.slug.localeCompare(b.slug);
      });
  }

  const startAnchor = preferences.startCoordinates ? {
    slug: preferences.startLocation || 'start',
    location: preferences.startCoordinates,
  } : null;
  const remaining = [...places].sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug));
  const ordered = [];
  let previous = startAnchor;

  while (remaining.length) {
    let bestIndex = 0;
    let bestRank = Number.NEGATIVE_INFINITY;
    for (let index = 0; index < remaining.length; index += 1) {
      const candidate = remaining[index];
      const travel = previous ? travelMinutes(previous, candidate, routeLookup, warnings) : 0;
      const rank = candidate.score * 100 - travel * 2;
      if (rank > bestRank || (rank === bestRank && candidate.slug.localeCompare(remaining[bestIndex].slug) < 0)) {
        bestRank = rank;
        bestIndex = index;
      }
    }
    const next = remaining.splice(bestIndex, 1)[0];
    ordered.push(next);
    previous = next;
  }
  return ordered;
}

export function planJourney(preferencesInput, { places = [], routeEdges = [] } = {}, { candidatePlaceIds = null, prioritizedPlaceIds = [], orderByStartDistance = false } = {}) {
  const normalizedPreferences = normalizeJourneyPreferences(preferencesInput);
  const warnings = new Set();
  const outsideCatalog = startIsOutsideCatalog(normalizedPreferences.startCoordinates, places);
  const preferences = outsideCatalog
    ? { ...normalizedPreferences, startCoordinates: null }
    : normalizedPreferences;
  if (outsideCatalog) {
    warnings.add('Current location is outside the Jerusalem route area; the itinerary starts within Jerusalem.');
  }
  const unmetPreferences = new Set();
  const budgetLimit = preferences.budgetMinor;
  const timeLimit = Math.floor(preferences.availableHours * 60);
  const routeLookup = buildTravelLookup(routeEdges);
  const allowedCandidates = Array.isArray(candidatePlaceIds) ? new Set(candidatePlaceIds.map(id).filter(Boolean)) : null;
  const priorityByPlaceId = new Map((prioritizedPlaceIds || []).map((placeId, index) => [id(placeId), index]));

  const matched = places
    .filter(place => !allowedCandidates || allowedCandidates.has(id(place.id ?? place._id)))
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
    .map(place => {
      const priority = priorityByPlaceId.get(id(place.id ?? place._id));
      const priorityBoost = priority === undefined ? 0 : (prioritizedPlaceIds.length - priority) * 100;
      return {
        ...place,
        score: scorePlace(place, preferences) + priorityBoost,
        visitMinutesEstimate: estimateVisitMinutes(place, preferences.pace),
      };
    });

  if (!matched.length) warnings.add('No places matched the selected preferences.');
  const routeCandidates = routeAwareCandidates(matched, preferences);
  const orderedCandidates = orderPlaces(routeCandidates, routeLookup, warnings, preferences, { orderByStartDistance });
  const orderedStops = [];
  let totalMinutes = 0;
  let travelMinutesTotal = 0;
  let costTotal = 0;
  let previous = preferences.startCoordinates ? {
    slug: preferences.startLocation || 'start',
    location: preferences.startCoordinates,
  } : null;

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
      placeType: place.placeType || 'attraction',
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

  const geometry = estimatedGeometry(preferences, orderedStops);
  const distanceMeters = geometryDistanceMeters(geometry);

  return {
    preferences,
    selectedPlaces: orderedStops.map(stop => stop.placeId),
    orderedStops,
    estimatedTotalDurationMinutes: totalMinutes,
    estimatedWalkingTravelMinutes: travelMinutesTotal,
    estimatedCostMinor: costTotal,
    estimatesAreApproximate: true,
    distanceMeters,
    durationSeconds: travelMinutesTotal ? travelMinutesTotal * 60 : null,
    geometry,
    routeSource: 'static-estimate',
    routeUpdatedAt: null,
    warnings: [...warnings],
    unmetPreferences: [...unmetPreferences],
  };
}
