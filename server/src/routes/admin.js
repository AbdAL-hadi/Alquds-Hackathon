import express from 'express';
import { requireRole } from '../middleware/auth.js';
import { COMMUNITY_CATEGORIES, EVENT_CATEGORIES, EVENT_STATUSES } from '../models/constants.js';

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function validObjectId(value) {
  return /^[a-f\d]{24}$/i.test(value);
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

function sendAdminResult(res, result, successStatus = 200) {
  if (result?.error === 'INVALID_ADMIN_PAYLOAD') return error(res, 400, 'INVALID_ADMIN_PAYLOAD', result.message || 'Invalid admin payload');
  if (result?.error === 'DUPLICATE_SLUG') return error(res, 409, 'DUPLICATE_PLACE_SLUG', 'Place slug already exists');
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'ADMIN_RECORD_NOT_FOUND', 'Admin record not found');
  if (result?.error === 'PLACE_NOT_FOUND') return error(res, 404, 'ADMIN_PLACE_NOT_FOUND', 'Place not found');
  return res.status(successStatus).json(result);
}

function sendEventResult(res, result, successStatus = 200) {
  if (result?.error === 'INVALID_EVENT_PAYLOAD') return error(res, 400, 'INVALID_EVENT_PAYLOAD', result.message || 'Invalid event payload');
  if (result?.error === 'INVALID_EVENT_STATUS') return error(res, 400, 'INVALID_EVENT_STATUS', 'Invalid event status');
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'EVENT_NOT_FOUND', 'Event not found');
  if (result?.error === 'COMMUNITY_NOT_FOUND') return error(res, 404, 'COMMUNITY_NOT_FOUND', 'Community not found');
  if (result?.error === 'COMMUNITY_REQUIRED') return error(res, 400, 'COMMUNITY_REQUIRED', 'A published event requires an active community and guide');
  if (result?.error === 'COMMUNITY_GUIDE_REQUIRED') return error(res, 400, 'COMMUNITY_GUIDE_REQUIRED', 'The event community must be active and have an active primary guide');
  return res.status(successStatus).json(result);
}

function sendCommunityResult(res, result, successStatus = 200) {
  if (result?.error === 'INVALID_COMMUNITY_PAYLOAD') return error(res, 400, 'INVALID_COMMUNITY_PAYLOAD', result.message || 'Invalid community payload');
  if (result?.error === 'INVALID_GUIDE_PAYLOAD') return error(res, 400, 'INVALID_GUIDE_PAYLOAD', result.message || 'Invalid guide payload');
  if (result?.error === 'GUIDE_NOT_FOUND') return error(res, 404, 'GUIDE_NOT_FOUND', 'Guide not found or inactive');
  if (result?.error === 'GUIDE_COMMUNITY_MISMATCH') return error(res, 400, 'GUIDE_COMMUNITY_MISMATCH', 'Guide must belong to this community');
  if (result?.error === 'COMMUNITY_NOT_FOUND') return error(res, 404, 'COMMUNITY_NOT_FOUND', 'Community not found');
  if (result?.error === 'COMMUNITY_HAS_EVENTS') return error(res, 409, 'COMMUNITY_HAS_EVENTS', 'Community cannot be deleted while it has events');
  if (result?.error === 'GUIDE_IS_PRIMARY') return error(res, 409, 'GUIDE_IS_PRIMARY', 'Primary guide cannot be deleted');
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'ADMIN_RECORD_NOT_FOUND', 'Admin record not found');
  return res.status(successStatus).json(result);
}

function requireAdminToken(adminApiToken) {
  return (req, res, next) => {
    if (!adminApiToken || req.method === 'GET') return next();
    if (req.get('X-Admin-Token') === adminApiToken) return next();
    return error(res, 401, 'ADMIN_TOKEN_REQUIRED', 'Admin token required');
  };
}

export function createAdminRouter({ isDatabaseReady, adminRepository, eventRepository = null, communityRepository = null, adminApiToken = '' }) {
  const router = express.Router();

  router.use(async (_req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    next();
  });

  router.get('/communities', requireRole('admin'), async (req, res) => {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) return error(res, 400, 'INVALID_COMMUNITY_FILTER', 'Invalid community pagination');
    if (req.query.category && !COMMUNITY_CATEGORIES.includes(req.query.category)) return error(res, 400, 'INVALID_COMMUNITY_FILTER', 'Invalid community category');
    return res.status(200).json(await communityRepository.listAdmin({ page, limit, category: req.query.category, q: req.query.q?.trim() || undefined, isActive: req.query.isActive === undefined ? undefined : req.query.isActive === 'true' }));
  });
  router.get('/guides', requireRole('admin'), async (req, res) => res.status(200).json(await communityRepository.listAdminGuides({ communityId: req.query.communityId })));
  router.post('/communities', requireRole('admin'), async (req, res) => sendCommunityResult(res, await communityRepository.createCommunity(req.body, req.auth.userId), 201));
  router.patch('/communities/:id', requireRole('admin'), async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_COMMUNITY_ID', 'Invalid community id');
    return sendCommunityResult(res, await communityRepository.updateCommunity(req.params.id, req.body));
  });
  router.delete('/communities/:id', requireRole('admin'), async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_COMMUNITY_ID', 'Invalid community id');
    return sendCommunityResult(res, await communityRepository.deleteCommunity(req.params.id));
  });
  router.post('/guides', requireRole('admin'), async (req, res) => sendCommunityResult(res, await communityRepository.createGuide(req.body, req.auth.userId), 201));
  router.patch('/guides/:id', requireRole('admin'), async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ID', 'Invalid guide id');
    return sendCommunityResult(res, await communityRepository.updateGuide(req.params.id, req.body));
  });
  router.delete('/guides/:id', requireRole('admin'), async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_GUIDE_ID', 'Invalid guide id');
    return sendCommunityResult(res, await communityRepository.deleteGuide(req.params.id));
  });

  router.get('/events', requireRole('admin'), async (req, res) => {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) return error(res, 400, 'INVALID_EVENT_FILTER', 'Invalid event pagination');
    if (req.query.q !== undefined && (typeof req.query.q !== 'string' || req.query.q.trim().length > 100)) return error(res, 400, 'INVALID_EVENT_FILTER', 'Invalid event search');
    if (req.query.status && !EVENT_STATUSES.includes(req.query.status)) return error(res, 400, 'INVALID_EVENT_FILTER', 'Invalid event status');
    if (req.query.category && !EVENT_CATEGORIES.includes(req.query.category)) return error(res, 400, 'INVALID_EVENT_FILTER', 'Invalid event category');
    const result = await eventRepository.listAdmin({
      page, limit, status: req.query.status, category: req.query.category,
      q: req.query.q?.trim() || undefined, date: req.query.date,
    });
    return res.status(200).json(result);
  });
  router.post('/events', requireRole('admin'), async (req, res) => sendEventResult(res, await eventRepository.create(req.body, req.auth.userId), 201));
  router.patch('/events/:id', requireRole('admin'), async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_EVENT_ID', 'Invalid event id');
    return sendEventResult(res, await eventRepository.update(req.params.id, req.body));
  });
  router.delete('/events/:id', requireRole('admin'), async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_EVENT_ID', 'Invalid event id');
    return sendEventResult(res, await eventRepository.delete(req.params.id));
  });
  for (const [action, status] of [['publish', 'published'], ['cancel', 'cancelled'], ['archive', 'archived']]) {
    router.post(`/events/:id/${action}`, requireRole('admin'), async (req, res) => {
      if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_EVENT_ID', 'Invalid event id');
      return sendEventResult(res, await eventRepository.setStatus(req.params.id, status));
    });
  }
  router.use(requireAdminToken(adminApiToken));

  router.get('/summary', async (_req, res) => res.status(200).json(await adminRepository.summary()));
  router.get('/quality', async (_req, res) => res.status(200).json(await adminRepository.quality()));

  router.get('/places', async (_req, res) => res.status(200).json(await adminRepository.listPlaces()));
  router.post('/places', async (req, res) => sendAdminResult(res, await adminRepository.createPlace(req.body), 201));
  router.patch('/places/:id', async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_PLACE_ID', 'Invalid place id');
    return sendAdminResult(res, await adminRepository.updatePlace(req.params.id, req.body));
  });
  router.patch('/places/:id/publish', async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_PLACE_ID', 'Invalid place id');
    return sendAdminResult(res, await adminRepository.publishPlace(req.params.id, req.body?.published));
  });
  router.delete('/places/:id', async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_PLACE_ID', 'Invalid place id');
    return sendAdminResult(res, await adminRepository.archivePlace(req.params.id));
  });

  router.get('/routes', async (_req, res) => res.status(200).json(await adminRepository.listRoutes()));
  router.post('/routes', async (req, res) => sendAdminResult(res, await adminRepository.createRoute(req.body), 201));
  router.patch('/routes/:id', async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_ROUTE_ID', 'Invalid route id');
    return sendAdminResult(res, await adminRepository.updateRoute(req.params.id, req.body));
  });
  router.delete('/routes/:id', async (req, res) => {
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_ROUTE_ID', 'Invalid route id');
    return sendAdminResult(res, await adminRepository.archiveRoute(req.params.id));
  });

  return router;
}
