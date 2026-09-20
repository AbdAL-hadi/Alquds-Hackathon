import express from 'express';

const OBJECT_ID = /^[a-f\d]{24}$/i;

function error(res, status, code, message) { return res.status(status).json({ error: { code, message } }); }

export function createGuidesRouter({ isDatabaseReady, communityRepository }) {
  const router = express.Router();
  router.use(async (_req, res, next) => {
    try {
      if (await isDatabaseReady()) return next();
    } catch { /* handled below */ }
    return error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
  });
  router.get('/', async (req, res, next) => {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 12);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) return error(res, 400, 'INVALID_GUIDE_FILTER', 'Invalid guide pagination');
    if (req.query.q !== undefined && (typeof req.query.q !== 'string' || req.query.q.trim().length > 100)) return error(res, 400, 'INVALID_GUIDE_FILTER', 'Invalid guide search');
    try { return res.status(200).json(await communityRepository.listGuides({ page, limit, q: req.query.q?.trim() || undefined })); } catch (requestError) { return next(requestError); }
  });
  router.get('/:id', async (req, res, next) => {
    if (!OBJECT_ID.test(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ID', 'Invalid guide id');
    try {
      const result = await communityRepository.findGuideById(req.params.id);
      return result ? res.status(200).json(result) : error(res, 404, 'GUIDE_NOT_FOUND', 'Guide not found');
    } catch (requestError) { return next(requestError); }
  });
  return router;
}
