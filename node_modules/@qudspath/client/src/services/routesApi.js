import { apiClient } from '../apiClient.js';

function jsonOptions(method, body, options = {}) {
  return {
    ...options,
    method,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: JSON.stringify(body),
  };
}

export function getWalkingDirections(payload, options) {
  return apiClient('/routes/directions', jsonOptions('POST', { profile: 'foot-walking', ...payload }, options));
}
