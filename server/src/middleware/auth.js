import { AUTH_COOKIE_NAME, readAuthCookie } from '../services/authService.js';

export function createOptionalAuthMiddleware(authRepository) {
  return async (req, _res, next) => {
    const token = readAuthCookie(req.headers.cookie);
    req.auth = null;
    req.authToken = token || null;
    if (!token || !authRepository?.getUserBySessionToken) return next();
    try {
      const user = await authRepository.getUserBySessionToken(token);
      if (user) req.auth = { user, userId: user.id, token };
    } catch {
      // A temporary database failure must not turn a public request into a 500.
    }
    return next();
  };
}

export function requireAuth(req, res, next) {
  if (req.auth?.userId) return next();
  return res.status(401).json({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required' } });
}

export function requireRole(...allowedRoles) {
  const allowed = new Set(allowedRoles);
  return (req, res, next) => {
    if (!req.auth?.userId || !req.auth?.user) {
      return res.status(401).json({ error: { code: 'AUTHENTICATION_REQUIRED', message: 'Authentication required' } });
    }
    const role = req.auth.user?.role || 'user';
    req.auth.role = role;
    if (allowed.has(role)) return next();
    return res.status(403).json({ error: { code: 'INSUFFICIENT_ROLE', message: 'Insufficient role' } });
  };
}

export function authCookieName() {
  return AUTH_COOKIE_NAME;
}
