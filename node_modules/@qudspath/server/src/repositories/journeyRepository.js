import { awardJourneyCompleted, awardPlaceVisit } from '../services/passportService.js';

function id(value) {
  return value == null ? null : String(value);
}

function ownershipFilter(identity) {
  if (identity?.userId) return { userId: id(identity.userId) };
  if (identity?.sessionId) return { sessionId: identity.sessionId };
  return {};
}

function ownedJourneyFilter(journeyId, identity) {
  return { _id: journeyId, ...ownershipFilter(identity) };
}

function presentProgress(progress = {}) {
  return {
    currentStopIndex: progress.currentStopIndex || 0,
    visitedStops: progress.visitedStops?.map(id) || [],
    skippedStops: progress.skippedStops?.map(id) || [],
    startedAt: progress.startedAt || null,
    completedAt: progress.completedAt || null,
    lastActionAt: progress.lastActionAt || null,
  };
}

function presentJourney(journey) {
  return {
    id: id(journey._id),
    userId: journey.userId,
    sessionId: journey.sessionId,
    selectedDate: journey.selectedDate,
    startLocation: journey.startLocation,
    startCoordinates: journey.startCoordinates || null,
    destinationCoordinates: journey.destinationCoordinates || null,
    availableHours: journey.availableHours,
    budgetMinor: journey.budgetMinor,
    currency: journey.currency,
    preferredLanguage: journey.preferredLanguage,
    interests: journey.interests,
    categories: journey.categories,
    accessibilityRequirements: journey.accessibilityRequirements,
    pace: journey.pace,
    datasetVersion: journey.datasetVersion || null,
    selectedPlaces: journey.selectedPlaces?.map(id) || [],
    orderedStops: journey.orderedStops?.map(stop => ({
      placeId: id(stop.placeId),
      slug: stop.slug,
      name: stop.name,
      description: stop.description || null,
      detailedDescription: stop.detailedDescription || null,
      location: stop.location || null,
      category: stop.category,
      interests: stop.interests,
      visitMinutesEstimate: stop.visitMinutesEstimate,
      travelFromPreviousMinutesEstimate: stop.travelFromPreviousMinutesEstimate,
      costMinorEstimate: stop.costMinorEstimate,
      estimateNotes: stop.estimateNotes,
    })) || [],
    estimatedTotalDurationMinutes: journey.estimatedTotalDurationMinutes,
    estimatedWalkingTravelMinutes: journey.estimatedWalkingTravelMinutes,
    distanceMeters: journey.distanceMeters ?? null,
    durationSeconds: journey.durationSeconds ?? null,
    geometry: journey.geometry || null,
    routeSource: journey.routeSource || null,
    routeUpdatedAt: journey.routeUpdatedAt || null,
    estimatedCostMinor: journey.estimatedCostMinor,
    warnings: journey.warnings || [],
    unmetPreferences: journey.unmetPreferences || [],
    estimatesAreApproximate: journey.estimatesAreApproximate,
    progress: presentProgress(journey.progress),
    status: journey.status,
    createdAt: journey.createdAt,
    updatedAt: journey.updatedAt,
  };
}

function stopIdSet(progress = {}, key) {
  return new Set((progress[key] || []).map(id));
}

function unresolvedStopIndex(journey, startIndex = 0) {
  const visited = stopIdSet(journey.progress, 'visitedStops');
  const skipped = stopIdSet(journey.progress, 'skippedStops');
  const stops = journey.orderedStops || [];
  for (let index = Math.max(0, startIndex); index < stops.length; index += 1) {
    const placeId = id(stops[index].placeId);
    if (!visited.has(placeId) && !skipped.has(placeId)) return index;
  }
  for (let index = 0; index < Math.max(0, startIndex); index += 1) {
    const placeId = id(stops[index].placeId);
    if (!visited.has(placeId) && !skipped.has(placeId)) return index;
  }
  return stops.length ? stops.length - 1 : 0;
}

function remainingDuration(journey) {
  const visited = stopIdSet(journey.progress, 'visitedStops');
  const skipped = stopIdSet(journey.progress, 'skippedStops');
  return (journey.orderedStops || []).reduce((total, stop) => {
    const placeId = id(stop.placeId);
    if (visited.has(placeId) || skipped.has(placeId)) return total;
    return total + stop.visitMinutesEstimate + stop.travelFromPreviousMinutesEstimate;
  }, 0);
}

function guideSummary(journey) {
  const progress = presentProgress(journey.progress);
  const totalStops = journey.orderedStops?.length || 0;
  const completedCount = new Set([...progress.visitedStops, ...progress.skippedStops]).size;
  return {
    id: id(journey._id),
    title: journeyTitle(journey),
    status: journey.status,
    totalStops,
    visitedCount: progress.visitedStops.length,
    skippedCount: progress.skippedStops.length,
    progressPercentage: totalStops ? Math.round((completedCount / totalStops) * 100) : 0,
    estimatedRemainingDurationMinutes: remainingDuration(journey),
    progress,
  };
}

function decorateStop(stop, { content, place, journey }) {
  if (!stop) return null;
  const notes = [...(stop.estimateNotes || [])];
  if (!content && !place?.description) notes.push('Guide content is limited because place content is missing.');
  return {
    placeId: id(stop.placeId),
    slug: stop.slug,
    name: stop.name,
    location: stop.location || null,
    category: stop.category,
    interests: stop.interests || [],
    visitMinutesEstimate: stop.visitMinutesEstimate,
    travelFromPreviousMinutesEstimate: stop.travelFromPreviousMinutesEstimate,
    accessibilityNotes: journey.accessibilityRequirements?.length
      ? journey.accessibilityRequirements.map(item => `Requested accessibility: ${item}`)
      : ['No special accessibility requirement selected.'],
    guideContent: {
      shortDescription: content?.shortText || place?.description?.[journey.preferredLanguage] || place?.description?.en || null,
      storyText: content?.detailedText || null,
      localTips: place?.localTip ? [place.localTip[journey.preferredLanguage] || place.localTip.en].filter(Boolean) : [],
      warnings: notes,
    },
  };
}

function journeyTitle(journey) {
  const firstStop = journey.orderedStops?.[0];
  if (firstStop?.name?.en) return `${firstStop.name.en} journey`;
  if (firstStop?.slug) return `${firstStop.slug} journey`;
  return `Journey from ${journey.startLocation}`;
}

function presentJourneySummary(journey) {
  const totalStops = journey.orderedStops?.length || 0;
  const visitedStopsCount = journey.progress?.visitedStops?.length || 0;
  const skippedStopsCount = journey.progress?.skippedStops?.length || 0;
  const completedStopsCount = new Set([
    ...(journey.progress?.visitedStops || []).map(id),
    ...(journey.progress?.skippedStops || []).map(id),
  ]).size;
  const nextStop = (journey.orderedStops || []).find(stop => {
    const placeId = id(stop.placeId);
    return ![
      ...(journey.progress?.visitedStops || []).map(id),
      ...(journey.progress?.skippedStops || []).map(id),
    ].includes(placeId);
  });
  return {
    id: id(journey._id),
    title: journeyTitle(journey),
    status: journey.status,
    createdAt: journey.createdAt,
    updatedAt: journey.updatedAt,
    estimatedTotalDurationMinutes: journey.estimatedTotalDurationMinutes,
    estimatedCostMinor: journey.estimatedCostMinor,
    currency: journey.currency,
    stopsCount: totalStops,
    visitedStopsCount,
    skippedStopsCount,
    completedStopsCount,
    nextStopName: nextStop?.name?.[journey.preferredLanguage] || nextStop?.name?.en || nextStop?.slug || null,
    progressPercentage: totalStops ? Math.round((completedStopsCount / totalStops) * 100) : 0,
    warningsCount: journey.warnings?.length || 0,
  };
}

export function presentJourneyPreview(plan) {
  return {
    userId: plan.preferences.userId,
    sessionId: plan.preferences.sessionId,
    selectedDate: plan.preferences.selectedDate,
    startLocation: plan.preferences.startLocation,
    startCoordinates: plan.preferences.startCoordinates,
    destinationCoordinates: plan.preferences.destinationCoordinates,
    datasetVersion: plan.preferences.datasetVersion,
    availableHours: plan.preferences.availableHours,
    budgetMinor: plan.preferences.budgetMinor,
    currency: plan.preferences.currency,
    preferredLanguage: plan.preferences.preferredLanguage,
    interests: plan.preferences.interests,
    categories: plan.preferences.categories,
    accessibilityRequirements: plan.preferences.accessibilityRequirements,
    pace: plan.preferences.pace,
    selectedPlaces: plan.selectedPlaces,
    orderedStops: plan.orderedStops,
    estimatedTotalDurationMinutes: plan.estimatedTotalDurationMinutes,
    estimatedWalkingTravelMinutes: plan.estimatedWalkingTravelMinutes,
    distanceMeters: plan.distanceMeters,
    durationSeconds: plan.durationSeconds,
    geometry: plan.geometry,
    routeSource: plan.routeSource,
    routeUpdatedAt: plan.routeUpdatedAt,
    estimatedCostMinor: plan.estimatedCostMinor,
    warnings: plan.warnings,
    unmetPreferences: plan.unmetPreferences,
    estimatesAreApproximate: plan.estimatesAreApproximate,
    status: 'preview',
  };
}

export function createJourneyRepository(models) {
  const { Place, RouteNode, RouteEdge, Journey, Content } = models;
  async function buildGuide(journey) {
    const currentIndex = Math.min(journey.progress?.currentStopIndex || 0, Math.max((journey.orderedStops?.length || 1) - 1, 0));
    const currentStop = journey.orderedStops?.[currentIndex] || null;
    const nextStop = journey.orderedStops?.[currentIndex + 1] || null;
    const currentPlaceId = currentStop?.placeId;
    const [content, place] = currentPlaceId ? await Promise.all([
      Content.findOne({ placeId: currentPlaceId, language: journey.preferredLanguage, published: true }).sort({ revision: -1 }).lean(),
      Place.findById(currentPlaceId).select('description localTip').lean(),
    ]) : [null, null];
    const progress = presentProgress(journey.progress);
    const visitedSet = new Set(progress.visitedStops);
    const skippedSet = new Set(progress.skippedStops);
    return {
      data: {
        journey: guideSummary(journey),
        currentStop: decorateStop(currentStop, { content, place, journey }),
        nextStop: nextStop ? {
          placeId: id(nextStop.placeId),
          slug: nextStop.slug,
          name: nextStop.name,
          location: nextStop.location || null,
          visitMinutesEstimate: nextStop.visitMinutesEstimate,
          travelFromPreviousMinutesEstimate: nextStop.travelFromPreviousMinutesEstimate,
        } : null,
        previousStops: (journey.orderedStops || []).filter(stop => visitedSet.has(id(stop.placeId)) || skippedSet.has(id(stop.placeId))).map(stop => ({
          placeId: id(stop.placeId),
          slug: stop.slug,
          name: stop.name,
          state: visitedSet.has(id(stop.placeId)) ? 'visited' : 'skipped',
        })),
        warnings: journey.warnings || [],
        accessibilityNotes: journey.accessibilityRequirements?.length
          ? journey.accessibilityRequirements.map(item => `Requested accessibility: ${item}`)
          : [],
      },
    };
  }

  async function saveProgress(journey, progress, status = journey.status) {
    journey.progress = progress;
    journey.status = status;
    await journey.save();
    return buildGuide(journey.toObject());
  }

  return Object.freeze({
    async getPlanningData({ datasetVersion = null } = {}) {
      const query = { published: true, archived: { $ne: true } };
      if (datasetVersion) query.datasetVersion = datasetVersion;
      const places = await Place.find(query)
        .select('_id slug name location category interests visitMinutes costMinor currency openingHours timezone routeOrder datasetVersion')
        .sort({ slug: 1, _id: 1 })
        .lean();
      const placeIds = places.map(place => place._id);
      const nodes = await RouteNode.find({ placeId: { $in: placeIds } }).select('_id placeId').lean();
      const nodeToPlace = new Map(nodes.map(node => [id(node._id), id(node.placeId)]));
      const edges = await RouteEdge.find({
        fromNodeId: { $in: nodes.map(node => node._id) },
        toNodeId: { $in: nodes.map(node => node._id) },
        archived: { $ne: true },
      }).select('fromNodeId toNodeId walkMinutes accessibilityStatus availability').lean();
      return {
        places: places.map(place => ({
          id: id(place._id),
          slug: place.slug,
          name: place.name,
          location: place.location,
          category: place.category,
          interests: place.interests,
          visitMinutes: place.visitMinutes,
          costMinor: place.costMinor,
          currency: place.currency,
          openingHours: place.openingHours,
          timezone: place.timezone,
          routeOrder: place.routeOrder,
          datasetVersion: place.datasetVersion,
          accessibilityStatus: 'unknown',
        })),
        routeEdges: edges.map(edge => ({
          fromPlaceId: nodeToPlace.get(id(edge.fromNodeId)),
          toPlaceId: nodeToPlace.get(id(edge.toNodeId)),
          walkMinutes: edge.walkMinutes,
          accessibilityStatus: edge.accessibilityStatus,
          availability: edge.availability,
        })),
      };
    },
    async createFromPlan(plan) {
      const journey = await Journey.create({
        userId: plan.preferences.userId,
        sessionId: plan.preferences.sessionId,
        selectedDate: plan.preferences.selectedDate,
        startLocation: plan.preferences.startLocation,
        startCoordinates: plan.preferences.startCoordinates,
        destinationCoordinates: plan.preferences.destinationCoordinates,
        datasetVersion: plan.preferences.datasetVersion,
        availableHours: plan.preferences.availableHours,
        budgetMinor: plan.preferences.budgetMinor,
        currency: plan.preferences.currency,
        preferredLanguage: plan.preferences.preferredLanguage,
        interests: plan.preferences.interests,
        categories: plan.preferences.categories,
        accessibilityRequirements: plan.preferences.accessibilityRequirements,
        pace: plan.preferences.pace,
        selectedPlaces: plan.selectedPlaces,
        orderedStops: plan.orderedStops,
        estimatedTotalDurationMinutes: plan.estimatedTotalDurationMinutes,
        estimatedWalkingTravelMinutes: plan.estimatedWalkingTravelMinutes,
        distanceMeters: plan.distanceMeters,
        durationSeconds: plan.durationSeconds,
        geometry: plan.geometry,
        routeSource: plan.routeSource,
        routeUpdatedAt: plan.routeUpdatedAt,
        estimatedCostMinor: plan.estimatedCostMinor,
        warnings: plan.warnings,
        unmetPreferences: plan.unmetPreferences,
        estimatesAreApproximate: plan.estimatesAreApproximate,
        status: 'planned',
      });
      return { data: presentJourney(journey.toObject()) };
    },
    async findById(journeyId, identity) {
      const journey = await Journey.findOne(ownedJourneyFilter(journeyId, identity)).lean();
      return journey ? { data: presentJourney(journey) } : null;
    },
    async listForIdentity({ userId, sessionId } = {}) {
      const query = {};
      if (userId) query.userId = userId;
      else if (sessionId) query.sessionId = sessionId;
      else return { data: [], meta: { count: 0 } };
      const journeys = await Journey.find(query).sort({ createdAt: -1, _id: -1 }).lean();
      return { data: journeys.map(presentJourneySummary), meta: { count: journeys.length } };
    },
    async updateStatus(journeyId, status, identity) {
      const journey = await Journey.findOneAndUpdate(
        ownedJourneyFilter(journeyId, identity),
        { $set: { status } },
        { returnDocument: 'after', runValidators: true },
      ).lean();
      return journey ? { data: presentJourney(journey) } : null;
    },
    async startJourney(journeyId, identity) {
      const journey = await Journey.findOne(ownedJourneyFilter(journeyId, identity));
      if (!journey) return { error: 'NOT_FOUND' };
      if (journey.status === 'archived') return { error: 'ARCHIVED' };
      const now = new Date();
      const progress = {
        ...presentProgress(journey.progress),
        currentStopIndex: unresolvedStopIndex(journey.toObject(), journey.progress?.currentStopIndex || 0),
        startedAt: journey.progress?.startedAt || now,
        completedAt: null,
        lastActionAt: now,
      };
      return saveProgress(journey, progress, 'active');
    },
    async getGuide(journeyId, identity) {
      const journey = await Journey.findOne(ownedJourneyFilter(journeyId, identity)).lean();
      return journey ? buildGuide(journey) : { error: 'NOT_FOUND' };
    },
    async updateProgress(journeyId, payload = {}, identity) {
      const journey = await Journey.findOne(ownedJourneyFilter(journeyId, identity));
      if (!journey) return { error: 'NOT_FOUND' };
      if (journey.status === 'archived') return { error: 'ARCHIVED' };
      const nextIndex = Number(payload.currentStopIndex);
      if (!Number.isInteger(nextIndex) || nextIndex < 0 || nextIndex >= journey.orderedStops.length) return { error: 'INVALID_PROGRESS' };
      const progress = { ...presentProgress(journey.progress), currentStopIndex: nextIndex, lastActionAt: new Date() };
      return saveProgress(journey, progress, journey.status === 'planned' ? 'active' : journey.status);
    },
    async markStop(journeyId, stopId, action, identity) {
      const journey = await Journey.findOne(ownedJourneyFilter(journeyId, identity));
      if (!journey) return { error: 'NOT_FOUND' };
      if (journey.status === 'archived') return { error: 'ARCHIVED' };
      const stopIndex = journey.orderedStops.findIndex(stop => id(stop.placeId) === stopId);
      if (stopIndex === -1) return { error: 'STOP_NOT_FOUND' };
      const progress = presentProgress(journey.progress);
      const visited = new Set(progress.visitedStops);
      const skipped = new Set(progress.skippedStops);
      if (action === 'visited') {
        visited.add(stopId);
        skipped.delete(stopId);
      } else {
        skipped.add(stopId);
        visited.delete(stopId);
      }
      const plain = journey.toObject();
      plain.progress = { ...progress, visitedStops: [...visited], skippedStops: [...skipped] };
      const completedCount = new Set([...visited, ...skipped]).size;
      const isComplete = completedCount >= journey.orderedStops.length;
      const now = new Date();
      const nextProgress = {
        ...progress,
        visitedStops: [...visited],
        skippedStops: [...skipped],
        currentStopIndex: isComplete ? stopIndex : unresolvedStopIndex(plain, stopIndex + 1),
        startedAt: progress.startedAt || now,
        completedAt: isComplete ? now : progress.completedAt,
        lastActionAt: now,
      };
      const result = await saveProgress(journey, nextProgress, isComplete ? 'completed' : 'active');
      if (action === 'visited') result.data.achievements = await awardPlaceVisit(models, journey.toObject(), stopId);
      if (isComplete) result.data.completionAchievements = await awardJourneyCompleted(models, journey.toObject());
      return result;
    },
    async completeJourney(journeyId, identity) {
      const journey = await Journey.findOne(ownedJourneyFilter(journeyId, identity));
      if (!journey) return { error: 'NOT_FOUND' };
      if (journey.status === 'archived') return { error: 'ARCHIVED' };
      const now = new Date();
      const progress = {
        ...presentProgress(journey.progress),
        startedAt: journey.progress?.startedAt || now,
        completedAt: now,
        lastActionAt: now,
      };
      const result = await saveProgress(journey, progress, 'completed');
      result.data.completionAchievements = await awardJourneyCompleted(models, journey.toObject());
      return result;
    },
  });
}
