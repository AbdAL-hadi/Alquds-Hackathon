import { apiClient } from './apiClient.js';

function jsonOptions(method, body, options = {}) {
  return { ...options, method, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, body: JSON.stringify(body) };
}

export function listEvents(filters = {}, options) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, value); });
  return apiClient(`/events${params.toString() ? `?${params}` : ''}`, options);
}

export function getEvent(id, options) { return apiClient(`/events/${encodeURIComponent(id)}`, options); }
export function attendEvent(id, options) { return apiClient(`/events/${encodeURIComponent(id)}/attendance`, jsonOptions('POST', {}, options)); }
export function cancelEventAttendance(id, options) { return apiClient(`/events/${encodeURIComponent(id)}/attendance`, { ...options, method: 'DELETE' }); }

export function listAdminEvents(filters = {}, options) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, value); });
  return apiClient(`/admin/events${params.toString() ? `?${params}` : ''}`, options);
}
export function createAdminEvent(payload, options) { return apiClient('/admin/events', jsonOptions('POST', payload, options)); }
export function updateAdminEvent(id, payload, options) { return apiClient(`/admin/events/${encodeURIComponent(id)}`, jsonOptions('PATCH', payload, options)); }
export function deleteAdminEvent(id, options) { return apiClient(`/admin/events/${encodeURIComponent(id)}`, { ...options, method: 'DELETE' }); }
export function publishAdminEvent(id, options) { return apiClient(`/admin/events/${encodeURIComponent(id)}/publish`, jsonOptions('POST', {}, options)); }
export function cancelAdminEvent(id, options) { return apiClient(`/admin/events/${encodeURIComponent(id)}/cancel`, jsonOptions('POST', {}, options)); }
export function archiveAdminEvent(id, options) { return apiClient(`/admin/events/${encodeURIComponent(id)}/archive`, jsonOptions('POST', {}, options)); }

export function listCommunities(filters = {}, options) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, value); });
  return apiClient(`/communities${params.toString() ? `?${params}` : ''}`, options);
}
export function getCommunity(id, options) { return apiClient(`/communities/${encodeURIComponent(id)}`, options); }
export function listCommunityEvents(id, filters = {}, options) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, value); });
  return apiClient(`/communities/${encodeURIComponent(id)}/events${params.toString() ? `?${params}` : ''}`, options);
}
export function getCommunityGuide(id, options) { return apiClient(`/communities/${encodeURIComponent(id)}/guide`, options); }
export function listGuides(filters = {}, options) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, value); });
  return apiClient(`/guides${params.toString() ? `?${params}` : ''}`, options);
}
export function getGuide(id, options) { return apiClient(`/guides/${encodeURIComponent(id)}`, options); }
export function listAdminCommunities(filters = {}, options) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, value); });
  return apiClient(`/admin/communities${params.toString() ? `?${params}` : ''}`, options);
}
export function listAdminGuides(filters = {}, options) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== null && value !== '') params.set(key, value); });
  return apiClient(`/admin/guides${params.toString() ? `?${params}` : ''}`, options);
}
export function createAdminCommunity(payload, options) { return apiClient('/admin/communities', jsonOptions('POST', payload, options)); }
export function updateAdminCommunity(id, payload, options) { return apiClient(`/admin/communities/${encodeURIComponent(id)}`, jsonOptions('PATCH', payload, options)); }
export function deleteAdminCommunity(id, options) { return apiClient(`/admin/communities/${encodeURIComponent(id)}`, { ...options, method: 'DELETE' }); }
export function createAdminGuide(payload, options) { return apiClient('/admin/guides', jsonOptions('POST', payload, options)); }
export function updateAdminGuide(id, payload, options) { return apiClient(`/admin/guides/${encodeURIComponent(id)}`, jsonOptions('PATCH', payload, options)); }
export function deleteAdminGuide(id, options) { return apiClient(`/admin/guides/${encodeURIComponent(id)}`, { ...options, method: 'DELETE' }); }
