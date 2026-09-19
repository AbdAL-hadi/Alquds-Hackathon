import express from 'express';
import { requireAuth } from '../middleware/auth.js';

function error(res, status, code, message, details) {
  return res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
}

async function requireDatabase(isDatabaseReady, res) {
  try {
    if (await isDatabaseReady()) return true;
  } catch {
    // Keep database details out of the response.
  }
  error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
  return false;
}

function sendProfileError(res, result) {
  if (result?.error === 'INVALID_INPUT') return error(res, 400, 'INVALID_PROFILE_INPUT', 'Invalid profile details', result.details);
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'USER_NOT_FOUND', 'User not found');
  return null;
}

export function createProfileRouter({ isDatabaseReady, authRepository, passportRepository, journeyRepository, feedRepository }) {
  const router = express.Router();

  router.get('/', requireAuth, async (req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    try {
      const [passport, journeys, posts] = await Promise.all([
        passportRepository.getByIdentity({ userId: req.auth.userId }),
        journeyRepository.listForIdentity({ userId: req.auth.userId }),
        feedRepository.listForAuthor({ userId: req.auth.userId, page: 1, limit: 20 }),
      ]);
      return res.status(200).json({
        data: {
          user: req.auth.user,
          passport: passport?.data || null,
          journeys: journeys?.data || [],
          feedPosts: posts?.data || [],
          feedPostCount: posts?.meta?.total || 0,
        },
      });
    } catch (requestError) {
      return next(requestError);
    }
  });

  router.patch('/', requireAuth, async (req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    try {
      const result = await authRepository.updateProfile(req.auth.userId, req.body || {});
      const handled = sendProfileError(res, result);
      if (handled) return handled;
      return res.status(200).json(result);
    } catch (requestError) {
      return next(requestError);
    }
  });

  return router;
}
