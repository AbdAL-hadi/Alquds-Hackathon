import { apiClient } from './apiClient.js';

function query(filters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.set('status', filters.status);
  if (filters.visibility) params.set('visibility', filters.visibility);
  if (filters.language) params.set('language', filters.language);
  const value = params.toString();
  return value ? `?${value}` : '';
}

function json(method, data, options) {
  return {
    ...options,
    method,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify(data),
  };
}

export function createGuideSession(data, options) {
  return apiClient('/guide-sessions', json('POST', data, options));
}

export function getGuideSessions(filters, options) {
  return apiClient(`/guide-sessions${query(filters)}`, options);
}

export function getGuideSession(id, options) {
  return apiClient(`/guide-sessions/${encodeURIComponent(id)}`, options);
}

export function getPublicGuideSessions(filters, options) {
  return apiClient(`/guide-sessions/public${query(filters)}`, options);
}

export function getPublicGuideSession(id, options) {
  return apiClient(`/guide-sessions/public/${encodeURIComponent(id)}`, options);
}

export function updateGuideSession(id, data, options) {
  return apiClient(`/guide-sessions/${encodeURIComponent(id)}`, json('PATCH', data, options));
}

export function startGuideSession(id, options) {
  return apiClient(`/guide-sessions/${encodeURIComponent(id)}/start`, { ...options, method: 'POST' });
}

export function endGuideSession(id, options) {
  return apiClient(`/guide-sessions/${encodeURIComponent(id)}/end`, { ...options, method: 'POST' });
}

export function cancelGuideSession(id, options) {
  return apiClient(`/guide-sessions/${encodeURIComponent(id)}/cancel`, { ...options, method: 'POST' });
}

export function advanceGuideSessionToNextStop(id, options) {
  return apiClient(`/guide-sessions/${encodeURIComponent(id)}/next-stop`, { ...options, method: 'POST' });
}

export function previewGuideSessionByCode(joinCode, options) {
  return apiClient(`/guide-sessions/join-preview/${encodeURIComponent(joinCode)}`, options);
}

export function joinGuideSession(joinCode, options) {
  return apiClient('/guide-sessions/join', json('POST', { joinCode }, options));
}

export function joinPublicGuideSession(id, options) {
  return apiClient(`/guide-sessions/${encodeURIComponent(id)}/join-public`, { ...options, method: 'POST' });
}

export function getMyGuidedSessions(filters, options) {
  return apiClient(`/guide-sessions/my-sessions${query(filters)}`, options);
}

export function getParticipantGuideSession(id, options) {
  return apiClient(`/guide-sessions/participant/${encodeURIComponent(id)}`, options);
}
