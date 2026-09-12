import { apiClient } from './apiClient.js';

export function listPlaces(filters = {}, options) {
  const params = new URLSearchParams();
  if (filters.category) params.set('category', filters.category);
  if (filters.interest) params.set('interest', filters.interest);
  const query = params.toString();
  return apiClient(`/places${query ? `?${query}` : ''}`, options);
}

export function getPlace(id, options) {
  return apiClient(`/places/${encodeURIComponent(id)}`, options);
}
