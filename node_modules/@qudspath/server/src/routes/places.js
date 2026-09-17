import express from 'express';
import { PLACE_CATEGORIES, PLACE_INTERESTS } from '../models/constants.js';

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function validFilter(value, allowed) {
  return value === undefined || (typeof value === 'string' && allowed.includes(value));
}

export function createPlacesRouter({ isDatabaseReady, placeRepository }) {
  const router = express.Router();
  router.use(async (_req, res, next) => {
    try {
      if (!await isDatabaseReady()) return error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
      return next();
    } catch {
      return error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
    }
  });
  router.get('/', async (req, res) => {
    const { category, interest } = req.query;
    if (!validFilter(category, PLACE_CATEGORIES) || !validFilter(interest, PLACE_INTERESTS)) {
      return error(res, 400, 'INVALID_FILTER', 'Invalid category or interest filter');
    }
    return res.json(await placeRepository.listPublished({ category, interest }));
  });
  router.get('/:id', async (req, res) => {
    const identifier = String(req.params.id || '').trim().toLowerCase();
    if (!/^(?:[a-f\d]{24}|[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(identifier)) {
      return error(res, 400, 'INVALID_PLACE_ID', 'Invalid place id or slug');
    }
    const finder = placeRepository.findPublishedByIdentifier || placeRepository.findPublishedById;
    const result = await finder(identifier);
    if (!result) return error(res, 404, 'PLACE_NOT_FOUND', 'Place not found');
    return res.json(result);
  });
  return router;
}
