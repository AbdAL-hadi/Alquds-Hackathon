import express from 'express';
import { JOURNEY_STATUSES } from '../models/constants.js';
import { JourneyValidationError, planJourney } from '../services/journeyPlanner.js';
import { presentJourneyPreview } from '../repositories/journeyRepository.js';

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

function sendGuideResult(res, result) {
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
  if (result?.error === 'ARCHIVED') return error(res, 409, 'JOURNEY_ARCHIVED', 'Archived journey cannot be modified');
  if (result?.error === 'STOP_NOT_FOUND') return error(res, 404, 'JOURNEY_STOP_NOT_FOUND', 'Journey stop not found');
  if (result?.error === 'INVALID_PROGRESS') return error(res, 400, 'INVALID_JOURNEY_PROGRESS', 'Invalid journey progress');
  return res.status(200).json(result);
}

async function buildPlan(req, res, journeyRepository) {
  try {
    const planningData = await journeyRepository.getPlanningData();
    return planJourney(req.body, planningData);
  } catch (err) {
    if (err instanceof JourneyValidationError) {
      validationError(res, err);
      return null;
    }
    throw err;
  }
}

export function createJourneysRouter({ isDatabaseReady, journeyRepository }) {
  const router = express.Router();

  router.post('/preview', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const plan = await buildPlan(req, res, journeyRepository);
    if (!plan) return;
    res.status(200).json({ data: presentJourneyPreview(plan) });
  });

  router.post('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const plan = await buildPlan(req, res, journeyRepository);
    if (!plan) return;
    const saved = await journeyRepository.createFromPlan(plan);
    res.status(201).json(saved);
  });

  router.get('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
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
    const result = await journeyRepository.updateStatus(req.params.id, status);
    if (!result) return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
    res.status(200).json(result);
  });

  router.post('/:id/start', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    return sendGuideResult(res, await journeyRepository.startJourney(req.params.id));
  });

  router.get('/:id/guide', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    return sendGuideResult(res, await journeyRepository.getGuide(req.params.id));
  });

  router.patch('/:id/progress', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    return sendGuideResult(res, await journeyRepository.updateProgress(req.params.id, req.body));
  });

  router.post('/:id/stops/:stopId/visit', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    if (!validObjectId(req.params.stopId)) return error(res, 400, 'INVALID_JOURNEY_STOP_ID', 'Invalid journey stop id');
    return sendGuideResult(res, await journeyRepository.markStop(req.params.id, req.params.stopId, 'visited'));
  });

  router.post('/:id/stops/:stopId/skip', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    if (!validObjectId(req.params.stopId)) return error(res, 400, 'INVALID_JOURNEY_STOP_ID', 'Invalid journey stop id');
    return sendGuideResult(res, await journeyRepository.markStop(req.params.id, req.params.stopId, 'skipped'));
  });

  router.post('/:id/complete', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    return sendGuideResult(res, await journeyRepository.completeJourney(req.params.id));
  });

  router.get('/:id', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    const result = await journeyRepository.findById(req.params.id);
    if (!result) return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
    res.status(200).json(result);
  });

  return router;
}
