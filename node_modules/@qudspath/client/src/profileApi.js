import { apiClient } from './apiClient.js';

function jsonOptions(method, body, options = {}) {
  return {
    ...options,
    method,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: JSON.stringify(body),
  };
}

export function getProfile(options) {
  return apiClient('/profile', options);
}

export function updateProfile(payload, options) {
  return apiClient('/profile', jsonOptions('PATCH', payload, options));
}
