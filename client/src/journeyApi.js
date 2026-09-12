import { apiClient } from './apiClient.js';

function jsonOptions(method, body, options = {}) {
  return {
    ...options,
    method,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: JSON.stringify(body),
  };
}

export function previewJourney(preferences, options) {
  return apiClient('/journeys/preview', jsonOptions('POST', preferences, options));
}

export function saveJourney(preferences, options) {
  return apiClient('/journeys', jsonOptions('POST', preferences, options));
}

export function listJourneys(identifier = {}, options) {
  const params = new URLSearchParams();
  if (identifier.userId) params.set('userId', identifier.userId);
  if (identifier.sessionId) params.set('sessionId', identifier.sessionId);
  const query = params.toString();
  return apiClient(`/journeys${query ? `?${query}` : ''}`, options);
}

export function getJourney(id, options) {
  return apiClient(`/journeys/${encodeURIComponent(id)}`, options);
}

export function updateJourneyStatus(id, status, options) {
  return apiClient(`/journeys/${encodeURIComponent(id)}/status`, jsonOptions('PATCH', { status }, options));
}

export function archiveJourney(id, options) {
  return updateJourneyStatus(id, 'archived', options);
}

export function startJourney(id, options) {
  return apiClient(`/journeys/${encodeURIComponent(id)}/start`, { ...options, method: 'POST' });
}

export function getJourneyGuide(id, options) {
  return apiClient(`/journeys/${encodeURIComponent(id)}/guide`, options);
}

export function updateJourneyProgress(id, payload, options) {
  return apiClient(`/journeys/${encodeURIComponent(id)}/progress`, jsonOptions('PATCH', payload, options));
}

export function markStopVisited(journeyId, stopId, options) {
  return apiClient(`/journeys/${encodeURIComponent(journeyId)}/stops/${encodeURIComponent(stopId)}/visit`, { ...options, method: 'POST' });
}

export function skipStop(journeyId, stopId, options) {
  return apiClient(`/journeys/${encodeURIComponent(journeyId)}/stops/${encodeURIComponent(stopId)}/skip`, { ...options, method: 'POST' });
}

export function completeJourney(id, options) {
  return apiClient(`/journeys/${encodeURIComponent(id)}/complete`, { ...options, method: 'POST' });
}
