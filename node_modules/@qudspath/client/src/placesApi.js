import { apiClient } from './apiClient.js';

export function listPlaces(filters = {}, options) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.interest) params.set('interest', filters.interest);
  if (filters.type) params.set('type', filters.type);
  if (filters.feature) params.set('feature', filters.feature);
  if (filters.map === true) params.set('map', 'true');
  if (filters.search) params.set('search', filters.search);
  if (Number.isFinite(filters.latitude)) params.set('latitude', String(filters.latitude));
  if (Number.isFinite(filters.longitude)) params.set('longitude', String(filters.longitude));
  if (Number.isFinite(filters.radius)) params.set('radius', String(filters.radius));
  if (filters.published === true) params.set('published', 'true');
  const query = params.toString();
  return apiClient(`/places${query ? `?${query}` : ''}`, options);
}

export function getPlace(id, options) {
  return apiClient(`/places/${encodeURIComponent(id)}`, options);
}
