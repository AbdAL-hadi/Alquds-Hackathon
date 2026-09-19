const GUEST_SESSION_STORAGE_KEY = 'qudspath:guest-session-id';
const LEGACY_SHARED_SESSION_ID = 'local-demo-session';

function createGuestSessionId() {
  const randomId = globalThis.crypto?.randomUUID?.();
  if (randomId) return `guest-${randomId}`;
  return `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getGuestSessionId() {
  const storage = globalThis.localStorage;
  if (!storage) return LEGACY_SHARED_SESSION_ID;

  try {
    const existing = storage.getItem(GUEST_SESSION_STORAGE_KEY);
    if (existing && existing !== LEGACY_SHARED_SESSION_ID) return existing;

    const next = createGuestSessionId();
    storage.setItem(GUEST_SESSION_STORAGE_KEY, next);
    return next;
  } catch {
    return createGuestSessionId();
  }
}

export const GUEST_SESSION_ID = getGuestSessionId();
