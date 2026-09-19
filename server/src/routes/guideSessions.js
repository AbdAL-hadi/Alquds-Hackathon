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

function sendGuideSessionResult(res, result, successStatus = 200) {
  if (result?.error === 'INVALID_INPUT') return error(res, 400, 'INVALID_GUIDE_SESSION_INPUT', 'Invalid guide session details', result.details);
  if (result?.error === 'INVALID_QUERY') return error(res, 400, 'INVALID_GUIDE_SESSION_QUERY', 'Invalid guide session query', result.details);
  if (result?.error === 'GUIDE_NOT_VERIFIED') return error(res, 403, 'GUIDE_NOT_VERIFIED', 'Verified guide status is required');
  if (result?.error === 'GUIDE_ROUTE_NOT_FOUND') return error(res, 404, 'GUIDE_ROUTE_NOT_FOUND', 'Guide route not found');
  if (result?.error === 'GUIDE_ROUTE_NOT_PUBLISHED') return error(res, 409, 'GUIDE_ROUTE_NOT_PUBLISHED', 'Guide route must be published before creating a session');
  if (result?.error === 'GUIDE_SESSION_NOT_FOUND') return error(res, 404, 'GUIDE_SESSION_NOT_FOUND', 'Guide session not found');
  if (result?.error === 'GUIDE_SESSION_NOT_EDITABLE') return error(res, 409, 'GUIDE_SESSION_NOT_EDITABLE', 'Only scheduled guide sessions can be updated');
  if (result?.error === 'JOIN_CODE_GENERATION_FAILED') return error(res, 500, 'JOIN_CODE_GENERATION_FAILED', 'Could not generate a unique join code');
  return res.status(successStatus).json(result);
}

export function createGuideSessionsRouter({ isDatabaseReady, guideSessionRepository }) {
  const router = express.Router();
  router.use(requireAuth, requireRole('tour_guide'));

  router.post('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return sendGuideSessionResult(res, await guideSessionRepository.create(req.auth.userId, req.auth.user, req.body || {}), 201);
  });

  router.get('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return sendGuideSessionResult(res, await guideSessionRepository.list(req.auth.userId, {
      status: req.query.status,
      visibility: req.query.visibility,
    }));
  });

  router.get('/:id', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.findById(req.params.id, req.auth.userId));
  });

  router.patch('/:id', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.update(req.params.id, req.auth.userId, req.body || {}));
  });

  return router;
}
