const JOIN_CODE_PATTERN = /^[A-Z2-9]{6}$/;
export const PENDING_JOIN_CODE_KEY = 'qudspath.pendingJoinCode';

export function normalizeJoinCode(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return JOIN_CODE_PATTERN.test(code) ? code : null;
}

export function buildGuideSessionJoinUrl(joinCode, location = globalThis.location) {
  const code = normalizeJoinCode(joinCode);
  if (!code || !location?.href) return null;
  const url = new URL(location.href);
  url.hash = `join=${encodeURIComponent(code)}`;
  return url.toString();
}

export function parseGuideSessionJoinIntent(location = globalThis.location) {
  const hash = location?.hash || '';
  if (!hash.startsWith('#')) return null;
  const params = new URLSearchParams(hash.slice(1));
  const code = normalizeJoinCode(params.get('join') || '');
  return code ? { joinCode: code } : null;
}

export function getStoredGuideSessionJoinCode(storage = globalThis.sessionStorage) {
  try {
    return normalizeJoinCode(storage?.getItem?.(PENDING_JOIN_CODE_KEY) || '');
  } catch {
    return null;
  }
}

export function storeGuideSessionJoinCode(value, storage = globalThis.sessionStorage) {
  const code = normalizeJoinCode(value);
  try {
    if (code) storage?.setItem?.(PENDING_JOIN_CODE_KEY, code);
    else storage?.removeItem?.(PENDING_JOIN_CODE_KEY);
  } catch {
    // Private browsing or storage policies should not break link handling.
  }
  return code;
}

export function clearStoredGuideSessionJoinCode(storage = globalThis.sessionStorage) {
  try {
    storage?.removeItem?.(PENDING_JOIN_CODE_KEY);
  } catch {
    // Ignore unavailable browser storage.
  }
}
