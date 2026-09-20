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
  if (result?.error === 'GUIDE_ALREADY_HAS_LIVE_SESSION') return error(res, 409, 'GUIDE_ALREADY_HAS_LIVE_SESSION', 'Guide already has a live session');
  if (result?.error === 'GUIDE_SESSION_CANNOT_START') return error(res, 409, 'GUIDE_SESSION_CANNOT_START', 'Only scheduled guide sessions can be started');
  if (result?.error === 'GUIDE_SESSION_CANNOT_END') return error(res, 409, 'GUIDE_SESSION_CANNOT_END', 'Only live guide sessions can be ended');
  if (result?.error === 'GUIDE_SESSION_CANNOT_CANCEL') return error(res, 409, 'GUIDE_SESSION_CANNOT_CANCEL', 'Only scheduled guide sessions can be cancelled');
  if (result?.error === 'GUIDE_SESSION_CANNOT_ADVANCE') return error(res, 409, 'GUIDE_SESSION_CANNOT_ADVANCE', 'Only live guide sessions can advance stops');
  if (result?.error === 'GUIDE_SESSION_AT_FINAL_STOP') return error(res, 409, 'GUIDE_SESSION_AT_FINAL_STOP', 'This session is already at the final stop');
  if (result?.error === 'JOIN_CODE_GENERATION_FAILED') return error(res, 500, 'JOIN_CODE_GENERATION_FAILED', 'Could not generate a unique join code');
  if (result?.error === 'INVALID_JOIN_CODE') return error(res, 400, 'INVALID_JOIN_CODE', 'Enter a valid session code');
  if (result?.error === 'GUIDE_SESSION_NOT_JOINABLE') return error(res, 409, 'GUIDE_SESSION_NOT_JOINABLE', 'This guided session is no longer available to join');
  if (result?.error === 'GUIDE_SESSION_FULL') return error(res, 409, 'GUIDE_SESSION_FULL', 'This guided session is full');
  if (result?.error === 'GUIDE_CANNOT_JOIN_OWN_SESSION') return error(res, 403, 'GUIDE_CANNOT_JOIN_OWN_SESSION', 'Guides cannot join their own session');
  if (result?.error === 'GUIDE_SESSION_JOIN_FAILED') return error(res, 409, 'GUIDE_SESSION_JOIN_FAILED', 'Could not join this guided session');
  return res.status(successStatus).json(result);
}

export function createGuideSessionsRouter({ isDatabaseReady, guideSessionRepository }) {
  const router = express.Router();

  router.get('/public', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return sendGuideSessionResult(res, await guideSessionRepository.listPublic({
      status: req.query.status,
      language: req.query.language,
    }));
  });

  router.get('/public/:id', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.findPublicById(req.params.id));
  });

  router.get('/join-preview/:joinCode', requireAuth, async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return sendGuideSessionResult(res, await guideSessionRepository.previewByJoinCode(req.params.joinCode, req.auth.userId));
  });

  router.post('/join', requireAuth, async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return sendGuideSessionResult(res, await guideSessionRepository.joinByCode(req.body?.joinCode, req.auth.userId));
  });

  router.post('/:id/join-public', requireAuth, async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.joinPublic(req.params.id, req.auth.userId));
  });

  router.get('/my-sessions', requireAuth, async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return sendGuideSessionResult(res, await guideSessionRepository.listParticipantSessions(req.auth.userId, {
      status: req.query.status,
    }));
  });

  router.get('/participant/:id', requireAuth, async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.findParticipantSessionById(req.params.id, req.auth.userId));
  });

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

  router.post('/:id/start', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.start(req.params.id, req.auth.userId, req.auth.user));
  });

  router.post('/:id/next-stop', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.nextStop(req.params.id, req.auth.userId));
  });

  router.post('/:id/end', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.end(req.params.id, req.auth.userId));
  });

  router.post('/:id/cancel', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_SESSION_ID', 'Invalid guide session id');
    return sendGuideSessionResult(res, await guideSessionRepository.cancel(req.params.id, req.auth.userId));
  });

  return router;
}
