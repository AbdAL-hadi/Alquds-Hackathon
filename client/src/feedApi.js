import { apiClient } from './apiClient.js';

export function getFeed(page = 1, limit = 10, options) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiClient(`/feed?${params}`, options);
}

export function getFeedPost(id, options) {
  return apiClient(`/feed/posts/${encodeURIComponent(id)}`, options);
}

export function createFeedPost(formData, options) {
  return apiClient('/feed/posts', { ...options, method: 'POST', body: formData });
}

export function deleteFeedPost(id, options) {
  return apiClient(`/feed/posts/${encodeURIComponent(id)}`, { ...options, method: 'DELETE' });
}
