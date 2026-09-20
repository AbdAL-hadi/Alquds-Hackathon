import express from 'express';
import { requireAuth } from '../middleware/auth.js';

const OBJECT_ID = /^[a-f\d]{24}$/i;
const CATEGORIES = new Set(['cultural', 'religious', 'historical', 'food', 'workshop', 'festival', 'walking-tour', 'other']);

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

async function requireDatabase(isDatabaseReady, res) {
  try {
    if (await isDatabaseReady()) return true;
  } catch { /* handled below */ }
  error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
  return false;
}

function pagination(query, max = 50) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 12);
  return Number.isInteger(page) && page >= 1 && Number.isInteger(limit) && limit >= 1 && limit <= max ? { page, limit } : null;
}

function filters(query, max = 50) {
  const paging = pagination(query, max);
  if (!paging) return null;
  const allowedDate = new Set(['all', 'upcoming', 'past']);
  if (query.category !== undefined && !CATEGORIES.has(query.category)) return null;
  if (query.communityId !== undefined && !OBJECT_ID.test(query.communityId)) return null;
  if (query.date !== undefined && !allowedDate.has(query.date)) return null;
  if (query.q !== undefined && (typeof query.q !== 'string' || query.q.trim().length > 100)) return null;
  const values = { ...paging, category: query.category, communityId: query.communityId, date: query.date, q: query.q?.trim() || undefined };
  if (query.from !== undefined) {
    const date = new Date(query.from);
    if (Number.isNaN(date.getTime())) return null;
    values.from = date;
  }
  if (query.to !== undefined) {
    const date = new Date(query.to);
    if (Number.isNaN(date.getTime())) return null;
    values.to = date;
  }
  return values;
}

function sendRepositoryError(res, result) {
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'EVENT_NOT_FOUND', 'Event not found');
  if (result?.error === 'EVENT_ENDED') return error(res, 409, 'EVENT_ENDED', 'This event has ended');
  if (result?.error === 'EVENT_FULL') return error(res, 409, 'EVENT_FULL', 'This event is full');
  return null;
}

export function createEventsRouter({ isDatabaseReady, eventRepository }) {
  const router = express.Router();
  router.use(async (_req, res, next) => {
    if (await requireDatabase(isDatabaseReady, res)) next();
  });

  router.get('/', async (req, res, next) => {
    const query = filters(req.query);
    if (!query) return error(res, 400, 'INVALID_EVENT_FILTER', 'Invalid event filter');
    try { return res.status(200).json(await eventRepository.listPublic({ ...query, userId: req.auth?.userId || null })); } catch (requestError) { return next(requestError); }
  });

  router.get('/:id', async (req, res, next) => {
    if (!OBJECT_ID.test(req.params.id)) return error(res, 400, 'INVALID_EVENT_ID', 'Invalid event id');
    try {
      const result = await eventRepository.findById(req.params.id, { userId: req.auth?.userId || null });
      return result ? res.status(200).json(result) : error(res, 404, 'EVENT_NOT_FOUND', 'Event not found');
    } catch (requestError) { return next(requestError); }
  });

  router.post('/:id/attendance', requireAuth, async (req, res, next) => {
    if (!OBJECT_ID.test(req.params.id)) return error(res, 400, 'INVALID_EVENT_ID', 'Invalid event id');
    try {
      const result = await eventRepository.attend(req.params.id, req.auth.userId);
      const handled = sendRepositoryError(res, result);
      return handled || res.status(201).json(result);
    } catch (requestError) { return next(requestError); }
  });

  router.delete('/:id/attendance', requireAuth, async (req, res, next) => {
    if (!OBJECT_ID.test(req.params.id)) return error(res, 400, 'INVALID_EVENT_ID', 'Invalid event id');
    try {
      const result = await eventRepository.cancelAttendance(req.params.id, req.auth.userId);
      const handled = sendRepositoryError(res, result);
      return handled || res.status(200).json(result);
    } catch (requestError) { return next(requestError); }
  });

  return router;
}
