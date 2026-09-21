import express from 'express';
import { planTrip, TripValidationError } from '../services/tripPlanner.js';
import { presentTripPreview } from '../repositories/tripRepository.js';

function error(res, status, code, message, details) {
  return res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
}

async function databaseReady(check, res) {
  try { if (await check()) return true; } catch { /* handled below */ }
  error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
  return false;
}

function identity(req, authEnabled, includeBody = false) {
  if (req.auth?.userId) return { userId: req.auth.userId, sessionId: null };
  const source = includeBody ? { ...req.query, ...req.body } : req.query;
  const sessionId = typeof source.sessionId === 'string' ? source.sessionId.trim() : '';
  if (sessionId && sessionId.length <= 160) return { userId: null, sessionId };
  if (!authEnabled) {
    const userId = typeof source.userId === 'string' ? source.userId.trim() : '';
    return userId ? { userId, sessionId: null } : null;
  }
  return null;
}

function validObjectId(value) {
  return /^[a-f\d]{24}$/i.test(value);
}

export function createTripsRouter({ isDatabaseReady, tripRepository, journeyRepository, routeService, aiRecommendationService, authEnabled = false }) {
  const router = express.Router();

  async function build(req, res) {
    const owner = identity(req, authEnabled, true);
    if (!owner) {
      error(res, 400, 'TRIP_IDENTITY_REQUIRED', 'A user account or guest session is required');
      return null;
    }
    try {
      const planningData = await journeyRepository.getPlanningData();
      return await planTrip({ ...req.body, ...owner }, planningData, { routeService, aiRecommendationService });
    } catch (caught) {
      if (caught instanceof TripValidationError) {
        error(res, 400, 'INVALID_TRIP_PREFERENCES', 'Invalid trip preferences', caught.errors);
        return null;
      }
      throw caught;
    }
  }

  router.post('/preview', async (req, res) => {
    if (!await databaseReady(isDatabaseReady, res)) return;
    const plan = await build(req, res);
    if (plan) res.status(200).json({ data: presentTripPreview(plan) });
  });

  router.post('/', async (req, res) => {
    if (!await databaseReady(isDatabaseReady, res)) return;
    const plan = await build(req, res);
    if (!plan) return;
    const savedJourneys = [];
    for (const journeyPlan of plan.journeyPlans) savedJourneys.push(await journeyRepository.createFromPlan(journeyPlan));
    res.status(201).json(await tripRepository.createFromPlan(plan, savedJourneys));
  });

  router.get('/', async (req, res) => {
    if (!await databaseReady(isDatabaseReady, res)) return;
    const owner = identity(req, authEnabled);
    if (!owner) return error(res, 400, 'TRIP_IDENTITY_REQUIRED', 'A user account or guest session is required');
    res.status(200).json(await tripRepository.listForIdentity(owner));
  });

  router.get('/:id', async (req, res) => {
    if (!await databaseReady(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_TRIP_ID', 'Invalid trip id');
    const owner = identity(req, authEnabled);
    if (!owner) return error(res, 400, 'TRIP_IDENTITY_REQUIRED', 'A user account or guest session is required');
    const trip = await tripRepository.findById(req.params.id, owner);
    if (!trip) return error(res, 404, 'TRIP_NOT_FOUND', 'Trip not found');
    res.status(200).json(trip);
  });

  return router;
}
