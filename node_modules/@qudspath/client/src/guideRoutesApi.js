import { apiClient } from './apiClient.js';

export function getGuideRoutes(options) {
  return apiClient('/guide-routes', options);
}

export function getGuideRoute(id, options) {
  return apiClient(`/guide-routes/${encodeURIComponent(id)}`, options);
}

export function createGuideRoute(data, options) {
  return apiClient('/guide-routes', {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify(data),
  });
}

export function updateGuideRoute(id, data, options) {
  return apiClient(`/guide-routes/${encodeURIComponent(id)}`, {
    ...options,
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: JSON.stringify(data),
  });
}

export function previewGuideRoute(id, options) {
  return apiClient(`/guide-routes/${encodeURIComponent(id)}/preview`, { ...options, method: 'POST' });
}

export function publishGuideRoute(id, options) {
  return apiClient(`/guide-routes/${encodeURIComponent(id)}/publish`, { ...options, method: 'POST' });
}

export function deleteGuideRoute(id, options) {
  return apiClient(`/guide-routes/${encodeURIComponent(id)}`, { ...options, method: 'DELETE' });
}

export function archiveGuideRoute(id, options) {
  return apiClient(`/guide-routes/${encodeURIComponent(id)}/archive`, { ...options, method: 'POST' });
}
