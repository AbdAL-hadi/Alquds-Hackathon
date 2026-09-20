import express from 'express';
import { HeritageVisionError, normalizeHeritageVisionResult } from '../services/heritageVisionService.js';
import { createVisionImageUploadMiddleware, hasValidVisionImageSignature } from '../middleware/visionUpload.js';

const RATE_WINDOW_MS = 60_000;
const DEFAULT_RATE_MAX = 10;

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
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

function validObjectId(value) {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function optionalObjectId(value) {
  if (value == null || value === '') return null;
  const trimmed = String(value).trim();
  return validObjectId(trimmed) ? trimmed : undefined;
}

function optionalCoordinate(value, min, max) {
  if (value == null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : undefined;
}

function optionalLanguage(value) {
  const language = String(value || 'en').trim().toLowerCase();
  return ['ar', 'en'].includes(language) ? language : 'en';
}

function rateIdentity(req) {
  return req.auth?.userId || req.body?.sessionId || req.ip || 'anonymous';
}

function rateLimiter({ max = DEFAULT_RATE_MAX } = {}) {
  const buckets = new Map();
  return (req, res, next) => {
    const key = rateIdentity(req);
    const now = Date.now();
    const bucket = buckets.get(key);
    if (!bucket || now - bucket.startedAt > RATE_WINDOW_MS) {
      buckets.set(key, { startedAt: now, count: 1 });
      return next();
    }
    bucket.count += 1;
    if (bucket.count > max) return error(res, 429, 'VISION_RATE_LIMITED', 'Too many discovery requests. Try again shortly.');
    return next();
  };
}

function currentStopFrom(journey, currentStopId) {
  if (!journey?.orderedStops?.length || !currentStopId) return null;
  return journey.orderedStops.find(stop => String(stop.placeId || stop.id || '') === currentStopId) || null;
}

function canAccessJourney(journey, req) {
  if (!journey) return false;
  const userId = req.auth?.userId ? String(req.auth.userId) : '';
  const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
  if (journey.userId) return Boolean(userId && String(journey.userId) === userId);
  if (journey.sessionId) return Boolean(sessionId && String(journey.sessionId) === sessionId);
  return true;
}

function normalizeJourneyRecord(result) {
  return result?.data || result?.journey || result || null;
}

async function loadJourneyContext(req, journeyRepository) {
  const journeyId = optionalObjectId(req.body?.journeyId);
  const currentStopId = optionalObjectId(req.body?.currentStopId);
  if (journeyId === undefined) return { error: ['INVALID_JOURNEY_ID', 'Invalid journey id'] };
  if (currentStopId === undefined) return { error: ['INVALID_JOURNEY_STOP_ID', 'Invalid journey stop id'] };
  if (!journeyId) return { journey: null, currentStop: null };
  if (!journeyRepository?.findById) return { error: ['JOURNEY_NOT_FOUND', 'Journey not found'], status: 404 };
  const identity = req.auth?.userId ? { userId: req.auth.userId, sessionId: null } : (req.body?.sessionId ? { userId: null, sessionId: String(req.body.sessionId).trim() } : null);
  const result = await journeyRepository.findById(journeyId, identity);
  const journey = normalizeJourneyRecord(result);
  if (!journey) return { error: ['JOURNEY_NOT_FOUND', 'Journey not found'], status: 404 };
  if (!canAccessJourney(journey, req)) return { error: ['DISCOVERY_FORBIDDEN', 'You cannot analyze this journey'], status: 403 };
  return { journey, currentStop: currentStopFrom(journey, currentStopId) };
}

function sendVisionError(res, err) {
  if (err instanceof HeritageVisionError) return error(res, err.status || 503, err.code || 'VISION_ANALYSIS_FAILED', err.message || 'Vision analysis failed');
  return error(res, 502, 'VISION_ANALYSIS_FAILED', 'Vision analysis failed');
}

export function createDiscoveryRouter({ isDatabaseReady, journeyRepository = {}, heritageVisionService = null, rateLimitMax = DEFAULT_RATE_MAX }) {
  const router = express.Router();
  const uploadImage = createVisionImageUploadMiddleware({ fields: 7 });

  router.post('/analyze', uploadImage, rateLimiter({ max: rateLimitMax }), async (req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!req.file) return error(res, 400, 'IMAGE_REQUIRED', 'An image is required');
    if (!hasValidVisionImageSignature(req.file)) return error(res, 400, 'INVALID_IMAGE_TYPE', 'Only JPEG, PNG, and WebP images are allowed');
    const latitude = optionalCoordinate(req.body?.latitude, -90, 90);
    const longitude = optionalCoordinate(req.body?.longitude, -180, 180);
    if (latitude === undefined || longitude === undefined) return error(res, 400, 'INVALID_LOCATION', 'Invalid location coordinates');

    try {
      const context = await loadJourneyContext(req, journeyRepository);
      if (context.error) return error(res, context.status || 400, context.error[0], context.error[1]);
      if (!heritageVisionService?.analyzeHeritageImage) return error(res, 503, 'VISION_NOT_CONFIGURED', 'Vision provider is not configured');
      const analysisContext = {
        journey: context.journey,
        currentStop: context.currentStop,
        location: latitude == null || longitude == null ? null : { latitude, longitude },
        preferredLanguage: optionalLanguage(req.body?.preferredLanguage),
      };
      const raw = await heritageVisionService.analyzeHeritageImage({
        imageBuffer: req.file.buffer,
        mimeType: req.file.mimetype,
        context: analysisContext,
      });
      return res.status(200).json({ data: normalizeHeritageVisionResult(raw, analysisContext) });
    } catch (requestError) {
      const handled = sendVisionError(res, requestError);
      if (handled) return handled;
      return next(requestError);
    }
  });

  return router;
}

