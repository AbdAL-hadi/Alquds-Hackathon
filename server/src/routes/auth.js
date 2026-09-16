import express from 'express';
import { clearAuthCookie, serializeAuthCookie } from '../services/authService.js';
import { requireAuth } from '../middleware/auth.js';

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

function authUnavailable(res) {
  return error(res, 503, 'AUTH_UNAVAILABLE', 'Authentication is not configured');
}

function sendAuthError(res, result) {
  if (result?.error === 'INVALID_INPUT') return error(res, 400, 'INVALID_AUTH_INPUT', 'Invalid account details', result.details);
  if (result?.error === 'EMAIL_EXISTS') return error(res, 409, 'EMAIL_ALREADY_REGISTERED', 'An account with this email already exists');
  if (result?.error === 'INVALID_CREDENTIALS') return error(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'USER_NOT_FOUND', 'User not found');
  return null;
}

export function createAuthRouter({ isDatabaseReady, authRepository, secureCookies = false }) {
  const router = express.Router();

  router.post('/register', async (req, res) => {
    if (!authRepository) return authUnavailable(res);
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : null;
    const result = await authRepository.register({
      displayName: req.body?.displayName ?? req.body?.name,
      email: req.body?.email,
      password: req.body?.password,
      sessionId: sessionId && sessionId.length <= 160 ? sessionId : null,
    });
    const handled = sendAuthError(res, result);
    if (handled) return handled;
    const token = await authRepository.createSession(result.data.id);
    res.set('Set-Cookie', serializeAuthCookie(token, { secure: secureCookies }));
    return res.status(201).json(result);
  });

  router.post('/login', async (req, res) => {
    if (!authRepository) return authUnavailable(res);
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const result = await authRepository.login({ email: req.body?.email, password: req.body?.password });
    const handled = sendAuthError(res, result);
    if (handled) return handled;
    const token = await authRepository.createSession(result.data.id);
    res.set('Set-Cookie', serializeAuthCookie(token, { secure: secureCookies }));
    return res.status(200).json(result);
  });

  router.post('/logout', async (req, res) => {
    if (!authRepository) return authUnavailable(res);
    if (!await requireDatabase(isDatabaseReady, res)) return;
    await authRepository.deleteSession(req.authToken);
    res.set('Set-Cookie', clearAuthCookie({ secure: secureCookies }));
    return res.status(204).send();
  });

  router.get('/me', async (req, res) => {
    if (!authRepository) return authUnavailable(res);
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!req.auth?.user) return error(res, 401, 'AUTHENTICATION_REQUIRED', 'Authentication required');
    return res.status(200).json({ data: req.auth.user });
  });

  router.patch('/me', requireAuth, async (req, res) => {
    if (!authRepository) return authUnavailable(res);
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const result = await authRepository.updateProfile(req.auth.userId, req.body || {});
    const handled = sendAuthError(res, result);
    if (handled) return handled;
    return res.status(200).json(result);
  });

  return router;
}
