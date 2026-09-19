import { apiClient } from './apiClient.js';

function jsonOptions(method, body, options = {}) {
  return {
    ...options,
    method,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: JSON.stringify(body),
  };
}

export function registerUser({ displayName, email, password, sessionId }, options) {
  return apiClient('/auth/register', jsonOptions('POST', { displayName, email, password, sessionId }, options));
}

export function loginUser({ email, password }, options) {
  return apiClient('/auth/login', jsonOptions('POST', { email, password }, options));
}

export function getCurrentUser(options) {
  return apiClient('/auth/me', options);
}

export function updateCurrentUser(payload, options) {
  return apiClient('/auth/me', jsonOptions('PATCH', payload, options));
}

export function logoutUser(options) {
  return apiClient('/auth/logout', { ...options, method: 'POST' });
}
