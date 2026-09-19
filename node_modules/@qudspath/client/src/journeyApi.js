import { apiClient } from './apiClient.js';
import { GUEST_SESSION_ID } from './session.js';

function jsonOptions(method, body, options = {}) {
  const { userId, sessionId, authenticated, ...fetchOptions } = options;
  return {
    ...fetchOptions,
    method,
    headers: { 'Content-Type': 'application/json', ...(fetchOptions.headers || {}) },
    body: JSON.stringify(body),
  };
}

function fetchOptions(options = {}) {
  const { userId, sessionId, authenticated, ...rest } = options;
  return rest;
}

function withGuestIdentity(path, options = {}) {
  if (options.authenticated) return path;
  const key = options.userId ? 'userId' : 'sessionId';
  const identity = options[key] || GUEST_SESSION_ID;
  return `${path}${path.includes('?') ? '&' : '?'}${key}=${encodeURIComponent(identity)}`;
}

export function previewJourney(preferences, options) {
  return apiClient('/journeys/preview', jsonOptions('POST', preferences, options));
}

export function saveJourney(preferences, options) {
  return apiClient('/journeys', jsonOptions('POST', preferences, options));
}

export function listJourneys(identifier = {}, options) {
  const params = new URLSearchParams();
  if (!identifier.authenticated && identifier.userId) params.set('userId', identifier.userId);
  if (!identifier.authenticated && identifier.sessionId) params.set('sessionId', identifier.sessionId);
  const query = params.toString();
  return apiClient(`/journeys${query ? `?${query}` : ''}`, fetchOptions(options));
}

export function getJourney(id, options) {
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(id)}`, options), fetchOptions(options));
}

export function updateJourneyStatus(id, status, options) {
  const requestOptions = jsonOptions('PATCH', { status }, options);
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(id)}/status`, options), requestOptions);
}

export function archiveJourney(id, options) {
  return updateJourneyStatus(id, 'archived', options);
}

export function startJourney(id, options) {
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(id)}/start`, options), { ...fetchOptions(options), method: 'POST' });
}

export function getJourneyGuide(id, options) {
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(id)}/guide`, options), fetchOptions(options));
}

export function updateJourneyProgress(id, payload, options) {
  const requestOptions = jsonOptions('PATCH', payload, options);
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(id)}/progress`, options), requestOptions);
}

export function markStopVisited(journeyId, stopId, options) {
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(journeyId)}/stops/${encodeURIComponent(stopId)}/visit`, options), { ...fetchOptions(options), method: 'POST' });
}

export function skipStop(journeyId, stopId, options) {
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(journeyId)}/stops/${encodeURIComponent(stopId)}/skip`, options), { ...fetchOptions(options), method: 'POST' });
}

export function addJourneyStop(journeyId, placeId, options) {
  const requestOptions = jsonOptions('POST', { placeId }, options);
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(journeyId)}/stops`, options), requestOptions);
}

export function rebuildJourney(journeyId, options) {
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(journeyId)}/rebuild`, options), { ...fetchOptions(options), method: 'POST' });
}

export function completeJourney(id, options) {
  return apiClient(withGuestIdentity(`/journeys/${encodeURIComponent(id)}/complete`, options), { ...fetchOptions(options), method: 'POST' });
}
