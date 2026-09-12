import express from 'express';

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

function requireAdminToken(adminApiToken) {
  return (req, res, next) => {
    if (!adminApiToken || req.method === 'GET') return next();
    if (req.get('X-Admin-Token') === adminApiToken) return next();
    return error(res, 401, 'ADMIN_TOKEN_REQUIRED', 'Admin token required');
  };
}

export function createAdminRouter({ isDatabaseReady, adminRepository, adminApiToken = '' }) {
  const router = express.Router();

  router.use(async (_req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    next();
  });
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
