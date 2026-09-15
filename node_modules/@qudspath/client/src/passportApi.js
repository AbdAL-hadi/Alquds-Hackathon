import { apiClient } from './apiClient.js';

function query(identifier = {}) {
  const params = new URLSearchParams();
  if (identifier.userId) params.set('userId', identifier.userId);
  if (identifier.sessionId) params.set('sessionId', identifier.sessionId);
  return params.toString();
}

export function getPassport(identifier, options) {
  const params = query(identifier);
  return apiClient(`/passport${params ? `?${params}` : ''}`, options);
}

export function getPassportChallenges(options) {
  return apiClient('/passport/challenges', options);
}

export function recalculatePassport(identifier, options = {}) {
  return apiClient('/passport/recalculate', {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: JSON.stringify(identifier),
  });
}
