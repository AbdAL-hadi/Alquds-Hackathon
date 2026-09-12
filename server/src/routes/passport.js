import express from 'express';

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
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

function identityFromQuery(req) {
  const userId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
  const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
  if (userId) return { userId };
  if (sessionId) return { sessionId };
  return null;
}

function sendPassportResult(res, result) {
  if (result?.error === 'MISSING_IDENTITY') return error(res, 400, 'PASSPORT_IDENTIFIER_REQUIRED', 'Passport requires userId or sessionId');
  return res.status(200).json(result);
}

export function createPassportRouter({ isDatabaseReady, passportRepository }) {
  const router = express.Router();

  router.get('/', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const identity = identityFromQuery(req);
    if (!identity) return error(res, 400, 'PASSPORT_IDENTIFIER_REQUIRED', 'Passport requires userId or sessionId');
    return sendPassportResult(res, await passportRepository.getByIdentity(identity));
  });

  router.get('/challenges', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    return res.status(200).json(passportRepository.challenges());
  });

  router.post('/recalculate', async (req, res) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const identity = req.body || {};
    return sendPassportResult(res, await passportRepository.recalculate(identity));
  });

  return router;
}
