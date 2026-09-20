import express from 'express';

const OBJECT_ID = /^[a-f\d]{24}$/i;
const CATEGORIES = new Set(['heritage-history', 'arts-crafts', 'food', 'families-children', 'youth-students', 'religious-paths', 'nature-adventures', 'other']);

function error(res, status, code, message) { return res.status(status).json({ error: { code, message } }); }

function filters(query, max = 50) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 12);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > max) return null;
  if (query.category && !CATEGORIES.has(query.category)) return null;
  if (query.q !== undefined && (typeof query.q !== 'string' || query.q.trim().length > 100)) return null;
  return { page, limit, category: query.category, q: query.q?.trim() || undefined };
}

export function createCommunitiesRouter({ isDatabaseReady, communityRepository, eventRepository }) {
  const router = express.Router();
  router.use(async (_req, res, next) => {
    try {
      if (await isDatabaseReady()) return next();
    } catch { /* handled below */ }
    return error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
  });

  router.get('/', async (req, res, next) => {
    const query = filters(req.query);
    if (!query) return error(res, 400, 'INVALID_COMMUNITY_FILTER', 'Invalid community filter');
    try { return res.status(200).json(await communityRepository.listPublic(query)); } catch (requestError) { return next(requestError); }
  });

  router.get('/:id/events', async (req, res, next) => {
    if (!OBJECT_ID.test(req.params.id)) return error(res, 400, 'INVALID_COMMUNITY_ID', 'Invalid community id');
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 12);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) return error(res, 400, 'INVALID_EVENT_FILTER', 'Invalid event pagination');
    try {
      const result = await eventRepository.listPublic({ page, limit, communityId: req.params.id, userId: req.auth?.userId || null });
      const community = await communityRepository.findPublic(req.params.id);
      return result && community ? res.status(200).json({ community, ...result }) : error(res, 404, 'COMMUNITY_NOT_FOUND', 'Community not found');
    } catch (requestError) { return next(requestError); }
  });

  router.get('/:id/guide', async (req, res, next) => {
    if (!OBJECT_ID.test(req.params.id)) return error(res, 400, 'INVALID_COMMUNITY_ID', 'Invalid community id');
    try {
      const result = await communityRepository.findGuide(req.params.id);
      return result ? res.status(200).json(result) : error(res, 404, 'COMMUNITY_GUIDE_NOT_FOUND', 'Community guide not found');
    } catch (requestError) { return next(requestError); }
  });

  router.get('/:id', async (req, res, next) => {
    if (!OBJECT_ID.test(req.params.id)) return error(res, 400, 'INVALID_COMMUNITY_ID', 'Invalid community id');
    try {
      const result = await communityRepository.findPublic(req.params.id);
      return result ? res.status(200).json({ data: result }) : error(res, 404, 'COMMUNITY_NOT_FOUND', 'Community not found');
    } catch (requestError) { return next(requestError); }
  });

  return router;
}
