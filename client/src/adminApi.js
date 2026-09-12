import { apiClient } from './apiClient.js';

function jsonOptions(method, body, options = {}) {
  return {
    ...options,
    method,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    body: JSON.stringify(body),
  };
}

export function getAdminSummary(options) {
  return apiClient('/admin/summary', options);
}

export function getDataQualityReport(options) {
  return apiClient('/admin/quality', options);
}

export function listAdminPlaces(options) {
  return apiClient('/admin/places', options);
}

export function createAdminPlace(payload, options) {
  return apiClient('/admin/places', jsonOptions('POST', payload, options));
}

export function updateAdminPlace(id, payload, options) {
  return apiClient(`/admin/places/${encodeURIComponent(id)}`, jsonOptions('PATCH', payload, options));
}

export function publishAdminPlace(id, published, options) {
  return apiClient(`/admin/places/${encodeURIComponent(id)}/publish`, jsonOptions('PATCH', { published }, options));
}

export function deleteOrArchiveAdminPlace(id, options) {
  return apiClient(`/admin/places/${encodeURIComponent(id)}`, { ...options, method: 'DELETE' });
}

export function listAdminRoutes(options) {
  return apiClient('/admin/routes', options);
}

export function createAdminRoute(payload, options) {
  return apiClient('/admin/routes', jsonOptions('POST', payload, options));
}

export function updateAdminRoute(id, payload, options) {
  return apiClient(`/admin/routes/${encodeURIComponent(id)}`, jsonOptions('PATCH', payload, options));
}

export function deleteAdminRoute(id, options) {
  return apiClient(`/admin/routes/${encodeURIComponent(id)}`, { ...options, method: 'DELETE' });
}
