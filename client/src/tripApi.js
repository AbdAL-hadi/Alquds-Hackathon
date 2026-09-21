import { apiClient } from './apiClient.js';
import { GUEST_SESSION_ID } from './session.js';

function bodyWithIdentity(payload, options = {}) {
  return options.authenticated ? payload : { ...payload, sessionId: options.sessionId || GUEST_SESSION_ID };
}

function json(method, payload, options = {}) {
  const { authenticated, sessionId, userId, ...rest } = options;
  return { ...rest, method, headers: { 'Content-Type': 'application/json', ...(rest.headers || {}) }, body: JSON.stringify(bodyWithIdentity(payload, options)) };
}

function pathWithIdentity(path, options = {}) {
  if (options.authenticated) return path;
  return `${path}${path.includes('?') ? '&' : '?'}sessionId=${encodeURIComponent(options.sessionId || GUEST_SESSION_ID)}`;
}

export function previewTrip(preferences, options = {}) {
  return apiClient('/trips/preview', json('POST', preferences, options));
}

export function saveTrip(preferences, options = {}) {
  return apiClient('/trips', json('POST', preferences, options));
}

export function listTrips(options = {}) {
  const { authenticated, sessionId, userId, ...rest } = options;
  return apiClient(pathWithIdentity('/trips', options), rest);
}

export function getTrip(id, options = {}) {
  const { authenticated, sessionId, userId, ...rest } = options;
  return apiClient(pathWithIdentity(`/trips/${encodeURIComponent(id)}`, options), rest);
}
