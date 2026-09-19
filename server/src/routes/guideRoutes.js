import express from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';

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

function validObjectId(value) {
  return /^[a-f\d]{24}$/i.test(value);
}

function sendGuideRouteResult(res, result, successStatus = 200) {
  if (result?.error === 'INVALID_INPUT') return error(res, 400, 'INVALID_GUIDE_ROUTE_INPUT', 'Invalid guide route details', result.details);
  if (result?.error === 'INVALID_QUERY') return error(res, 400, 'INVALID_GUIDE_ROUTE_QUERY', 'Invalid guide route query', result.details);
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'GUIDE_ROUTE_NOT_FOUND', 'Guide route not found');
  if (result?.error === 'UNVERIFIED_GUIDE') return error(res, 403, 'GUIDE_NOT_VERIFIED', 'Verified guide status is required');
  if (result?.error === 'ARCHIVED_READ_ONLY') return error(res, 409, 'GUIDE_ROUTE_ARCHIVED_READ_ONLY', 'Archived guide routes are read-only');
  if (result?.error === 'CANNOT_DELETE') return error(res, 409, 'GUIDE_ROUTE_CANNOT_DELETE', 'Only draft guide routes can be deleted');
  if (result?.error === 'ROUTE_UNAVAILABLE') return error(res, 502, 'GUIDE_ROUTE_GEOMETRY_UNAVAILABLE', 'Guide route geometry could not be generated');
  return res.status(successStatus).json(result);
}

export function createGuideRoutesRouter({ isDatabaseReady, guideRouteRepository, routeService }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('tour_guide'));

  router.post('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return sendGuideRouteResult(res, await guideRouteRepository.create(req.auth.userId, req.body || {}), 201);
  });

  router.get('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return sendGuideRouteResult(res, await guideRouteRepository.list(req.auth.userId, {
      status: req.query.status,
      visibility: req.query.visibility,
    }));
  });

  router.get('/:id', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ROUTE_ID', 'Invalid guide route id');
    return sendGuideRouteResult(res, await guideRouteRepository.findById(req.params.id, req.auth.userId));
  });

  router.patch('/:id', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ROUTE_ID', 'Invalid guide route id');
    return sendGuideRouteResult(res, await guideRouteRepository.update(req.params.id, req.auth.userId, req.body || {}));
  });

  router.delete('/:id', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ROUTE_ID', 'Invalid guide route id');
    return sendGuideRouteResult(res, await guideRouteRepository.delete(req.params.id, req.auth.userId));
  });

  router.post('/:id/publish', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ROUTE_ID', 'Invalid guide route id');
    return sendGuideRouteResult(res, await guideRouteRepository.publish(req.params.id, req.auth.userId, req.auth.user, routeService));
  });

  router.post('/:id/preview', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ROUTE_ID', 'Invalid guide route id');
    return sendGuideRouteResult(res, await guideRouteRepository.preview(req.params.id, req.auth.userId, routeService));
  });

  router.post('/:id/archive', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ROUTE_ID', 'Invalid guide route id');
    return sendGuideRouteResult(res, await guideRouteRepository.archive(req.params.id, req.auth.userId));
  });

  return router;
}
