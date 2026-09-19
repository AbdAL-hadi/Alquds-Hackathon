import express from 'express';
import { JOURNEY_STATUSES } from '../models/constants.js';
import { JourneyValidationError, planJourney } from '../services/journeyPlanner.js';
import { validateAiRecommendation } from '../services/aiRecommendationService.js';
import { presentJourneyPreview } from '../repositories/journeyRepository.js';
import { OrsServiceError } from '../services/orsService.js';

function error(res, status, code, message, details) {
  return res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
}

async function requireDatabase(isDatabaseReady, res) {
  try {
    if (await isDatabaseReady()) return true;
  } catch {
    // handled below
  }
  error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
  return false;
}

function validationError(res, validation) {
  return error(res, 400, 'INVALID_JOURNEY_PREFERENCES', 'Invalid journey preferences', validation.errors);
}

function validObjectId(value) {
  return /^[a-f\d]{24}$/i.test(value);
}

function validIdentity(value) {
  return value === undefined || (typeof value === 'string' && value.trim().length > 0 && value.length <= 160);
}

function requestIdentity(req, authEnabled, { includeBody = false } = {}) {
  if (!authEnabled) return null;
  if (req.auth?.userId) return { userId: req.auth.userId, sessionId: null };
  const source = includeBody ? { ...req.query, ...req.body } : req.query;
  const sessionId = typeof source.sessionId === 'string' ? source.sessionId.trim() : '';
  return sessionId && sessionId.length <= 160 ? { userId: null, sessionId } : null;
}

function identityError(res) {
  return error(res, 400, 'JOURNEY_IDENTITY_REQUIRED', 'A user account or guest session is required');
}

function sendGuideResult(res, result) {
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
  if (result?.error === 'ARCHIVED') return error(res, 409, 'JOURNEY_ARCHIVED', 'Archived journey cannot be modified');
  if (result?.error === 'EMPTY') return error(res, 409, 'JOURNEY_EMPTY', 'Add a place before starting this journey');
  if (result?.error === 'STOP_NOT_FOUND') return error(res, 404, 'JOURNEY_STOP_NOT_FOUND', 'Journey stop not found');
  if (result?.error === 'INVALID_PROGRESS') return error(res, 400, 'INVALID_JOURNEY_PROGRESS', 'Invalid journey progress');
  return res.status(200).json(result);
}

function sendAddPlaceResult(res, result) {
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
  if (result?.error === 'PLACE_NOT_FOUND') return error(res, 404, 'PLACE_NOT_FOUND', 'Place not found');
  if (result?.error === 'ARCHIVED') return error(res, 409, 'JOURNEY_ARCHIVED', 'Archived journey cannot be modified');
  if (result?.error === 'COMPLETED') return error(res, 409, 'JOURNEY_COMPLETED', 'Completed journey cannot be modified');
  return res.status(200).json(result);
}

function sendRebuildResult(res, result) {
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
  if (result?.error === 'ARCHIVED') return error(res, 409, 'JOURNEY_ARCHIVED', 'Archived journey cannot be modified');
  if (result?.error === 'COMPLETED') return error(res, 409, 'JOURNEY_COMPLETED', 'Completed journey cannot be modified');
  if (result?.error === 'NOT_EMPTY') return error(res, 409, 'JOURNEY_NOT_EMPTY', 'Only an empty journey can be rebuilt');
  return res.status(200).json(result);
}

function pointToPair(point) {
  return Array.isArray(point?.coordinates) ? point.coordinates : null;
}

function routeWarning(err) {
  if (err instanceof OrsServiceError && err.code === 'ORS_RATE_LIMITED') {
    return 'Live route rate limit reached; showing an estimated route.';
  }
  return 'Live route unavailable; showing an estimated route.';
}

async function attachLiveRoute(plan, routeService) {
  const start = pointToPair(plan.preferences.startCoordinates);
  const stopPairs = (plan.orderedStops || []).map(stop => pointToPair(stop.location)).filter(Boolean);
  const destination = pointToPair(plan.preferences.destinationCoordinates) || stopPairs.at(-1);
  if (!start || !destination || !stopPairs.length || !routeService?.getDirections) return plan;
  const waypoints = pointToPair(plan.preferences.destinationCoordinates) ? stopPairs : stopPairs.slice(0, -1);
  try {
    const liveRoute = await routeService.getDirections({ start, end: destination, waypoints, profile: 'foot-walking' });
    const liveTravelMinutes = Math.max(0, Math.round(liveRoute.durationSeconds / 60));
    const visitMinutes = plan.orderedStops.reduce((total, stop) => total + stop.visitMinutesEstimate, 0);
    return {
      ...plan,
      estimatedWalkingTravelMinutes: liveTravelMinutes,
      estimatedTotalDurationMinutes: visitMinutes + liveTravelMinutes,
      distanceMeters: Math.round(liveRoute.distanceMeters),
      durationSeconds: Math.round(liveRoute.durationSeconds),
      geometry: liveRoute.geometry,
      routeSource: liveRoute.source,
      routeUpdatedAt: new Date(),
      estimatesAreApproximate: false,
    };
  } catch (err) {
    return {
      ...plan,
      warnings: [...new Set([...(plan.warnings || []), routeWarning(err)])],
      estimatesAreApproximate: true,
      routeSource: 'static-estimate',
    };
  }
}

function plannerCandidates(plan, planningData) {
  const selectedIds = new Set((plan.orderedStops || []).map(stop => String(stop.placeId)));
  return (planningData.places || []).filter(place => selectedIds.has(String(place.id)));
}

function curatedCandidateIds(input, planningData) {
  if (input?.curatedPlaceSlugs === undefined) return null;
  if (!Array.isArray(input.curatedPlaceSlugs)) {
    throw new JourneyValidationError([{ field: 'curatedPlaceSlugs', message: 'curatedPlaceSlugs must be an array' }]);
  }
  const slugs = [...new Set(input.curatedPlaceSlugs
    .filter(slug => typeof slug === 'string' && slug.trim())
    .map(slug => slug.trim()))];
  if (!slugs.length) {
    throw new JourneyValidationError([{ field: 'curatedPlaceSlugs', message: 'Choose at least one curated place' }]);
  }
  const bySlug = new Map((planningData.places || []).map(place => [place.slug, place]));
  const missing = slugs.filter(slug => !bySlug.has(slug));
  if (missing.length) {
    throw new JourneyValidationError([{ field: 'curatedPlaceSlugs', message: 'A curated place is unavailable' }]);
  }
  return slugs.map(slug => String(bySlug.get(slug).id));
}

async function buildPlan(req, res, journeyRepository, routeService, authEnabled, aiRecommendationService) {
  try {
    const planningData = await journeyRepository.getPlanningData({ datasetVersion: req.body?.datasetVersion || null });
    const identity = requestIdentity(req, authEnabled, { includeBody: true });
    if (authEnabled && !identity) {
      identityError(res);
      return null;
    }
    const input = authEnabled
      ? { ...req.body, userId: identity.userId, sessionId: identity.sessionId }
      : req.body;
    const curatedIds = curatedCandidateIds(input, planningData);
    const rulesPlan = planJourney(input, planningData, curatedIds ? {
      candidatePlaceIds: curatedIds,
      orderByStartDistance: true,
    } : undefined);
    const candidates = plannerCandidates(rulesPlan, planningData);
    const aiResponse = await aiRecommendationService?.rankCandidates({
      preferences: rulesPlan.preferences,
      candidates,
    }) || { source: 'rules', warnings: [] };
    let plan = rulesPlan;
    let recommendationSource = 'rules';
    let recommendationReason = null;
    let recommendationWarnings = [...(aiResponse.warnings || [])];
    if (aiResponse.source === 'ai') {
      const validated = validateAiRecommendation(aiResponse.result, candidates);
      if (validated.valid) {
        plan = planJourney(input, planningData, {
          candidatePlaceIds: validated.placeIds,
          prioritizedPlaceIds: validated.placeIds,
          orderByStartDistance: Boolean(curatedIds),
        });
        recommendationSource = 'ai';
        recommendationReason = validated.reason || null;
        recommendationWarnings = validated.warnings;
      } else {
        recommendationWarnings = [...recommendationWarnings, ...validated.warnings, 'AI unavailable - showing a reliable estimated route.'];
      }
    }
    plan = {
      ...plan,
      recommendationSource,
      recommendationReason,
      recommendationWarnings: [...new Set(recommendationWarnings)],
    };
    return attachLiveRoute(plan, routeService);
  } catch (err) {
    if (err instanceof JourneyValidationError) {
      validationError(res, err);
      return null;
    }
    throw err;
  }
}

export function createJourneysRouter({ isDatabaseReady, journeyRepository, routeService, authEnabled = false, aiRecommendationService = null }) {
  const router = express.Router();

  router.post('/preview', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const plan = await buildPlan(req, res, journeyRepository, routeService, authEnabled, aiRecommendationService);
    if (!plan) return;
    res.status(200).json({ data: presentJourneyPreview(plan) });
  });

  router.post('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const plan = await buildPlan(req, res, journeyRepository, routeService, authEnabled, aiRecommendationService);
    if (!plan) return;
    const saved = await journeyRepository.createFromPlan(plan);
    res.status(201).json(saved);
  });

  router.get('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (authEnabled) {
      const identity = requestIdentity(req, true);
      if (!identity) return identityError(res);
      return res.status(200).json(await journeyRepository.listForIdentity(identity));
    }
    if (!validIdentity(req.query.userId) || !validIdentity(req.query.sessionId)) {
      return error(res, 400, 'INVALID_JOURNEY_QUERY', 'Invalid userId or sessionId query');
    }
    res.status(200).json(await journeyRepository.listForIdentity({
      userId: req.query.userId,
      sessionId: req.query.sessionId,
    }));
  });

  router.patch('/:id/status', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const { status } = req.body || {};
    if (!JOURNEY_STATUSES.includes(status)) {
      return error(res, 400, 'INVALID_JOURNEY_STATUS', 'Invalid journey status');
    }
    const identity = requestIdentity(req, authEnabled);
    if (authEnabled && !identity) return identityError(res);
    const result = await journeyRepository.updateStatus(req.params.id, status, identity);
    if (!result) return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
    res.status(200).json(result);
  });

  router.post('/:id/rebuild', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const identity = requestIdentity(req, authEnabled, { includeBody: true });
    if (authEnabled && !identity) return identityError(res);
    const existing = await journeyRepository.findById(req.params.id, identity);
    if (!existing) return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
    if (existing.data.status === 'archived') return error(res, 409, 'JOURNEY_ARCHIVED', 'Archived journey cannot be modified');
    if (existing.data.status === 'completed') return error(res, 409, 'JOURNEY_COMPLETED', 'Completed journey cannot be modified');
    if (existing.data.orderedStops?.length) return error(res, 409, 'JOURNEY_NOT_EMPTY', 'Only an empty journey can be rebuilt');

    const rebuildRequest = Object.create(req);
    rebuildRequest.body = { ...existing.data, sessionId: existing.data.sessionId || req.body?.sessionId };
    const plan = await buildPlan(rebuildRequest, res, journeyRepository, routeService, authEnabled, aiRecommendationService);
    if (!plan) return;
    return sendRebuildResult(res, await journeyRepository.replaceEmptyJourneyPlan(req.params.id, plan, identity));
  });

  router.post('/:id/start', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const identity = requestIdentity(req, authEnabled, { includeBody: true });
    if (authEnabled && !identity) return identityError(res);
    return sendGuideResult(res, await journeyRepository.startJourney(req.params.id, identity));
  });

  router.get('/:id/guide', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const identity = requestIdentity(req, authEnabled);
    if (authEnabled && !identity) return identityError(res);
    return sendGuideResult(res, await journeyRepository.getGuide(req.params.id, identity));
  });

  router.patch('/:id/progress', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const identity = requestIdentity(req, authEnabled, { includeBody: true });
    if (authEnabled && !identity) return identityError(res);
    return sendGuideResult(res, await journeyRepository.updateProgress(req.params.id, req.body, identity));
  });

  router.post('/:id/stops', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const placeId = typeof req.body?.placeId === 'string' ? req.body.placeId.trim() : '';
    if (!validObjectId(placeId)) return error(res, 400, 'INVALID_PLACE_ID', 'A real place id is required');
    const identity = requestIdentity(req, authEnabled, { includeBody: true });
    if (authEnabled && !identity) return identityError(res);
    return sendAddPlaceResult(res, await journeyRepository.addPlaceToJourney(req.params.id, placeId, identity, routeService));
  });

  router.post('/:id/stops/:stopId/visit', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    if (!validObjectId(req.params.stopId)) return error(res, 400, 'INVALID_JOURNEY_STOP_ID', 'Invalid journey stop id');
    const identity = requestIdentity(req, authEnabled, { includeBody: true });
    if (authEnabled && !identity) return identityError(res);
    return sendGuideResult(res, await journeyRepository.markStop(req.params.id, req.params.stopId, 'visited', identity));
  });

  router.post('/:id/stops/:stopId/skip', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    if (!validObjectId(req.params.stopId)) return error(res, 400, 'INVALID_JOURNEY_STOP_ID', 'Invalid journey stop id');
    const identity = requestIdentity(req, authEnabled, { includeBody: true });
    if (authEnabled && !identity) return identityError(res);
    return sendGuideResult(res, await journeyRepository.markStop(req.params.id, req.params.stopId, 'skipped', identity));
  });

  router.post('/:id/complete', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const identity = requestIdentity(req, authEnabled, { includeBody: true });
    if (authEnabled && !identity) return identityError(res);
    return sendGuideResult(res, await journeyRepository.completeJourney(req.params.id, identity));
  });

  router.get('/:id', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const identity = requestIdentity(req, authEnabled);
    if (authEnabled && !identity) return identityError(res);
    const result = await journeyRepository.findById(req.params.id, identity);
    if (!result) return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
    res.status(200).json(result);
  });

  return router;
}
