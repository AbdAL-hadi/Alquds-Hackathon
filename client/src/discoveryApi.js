import { apiClient } from './apiClient.js';
import { GUEST_SESSION_ID } from './session.js';

export const DISCOVERY_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const DISCOVERY_ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function analyzeHeritageImage({ image, latitude, longitude, journeyId, currentStopId, preferredLanguage = 'en', sessionId = GUEST_SESSION_ID, signal } = {}) {
  const form = new FormData();
  form.append('image', image);
  if (latitude != null) form.append('latitude', String(latitude));
  if (longitude != null) form.append('longitude', String(longitude));
  if (journeyId) form.append('journeyId', journeyId);
  if (currentStopId) form.append('currentStopId', currentStopId);
  if (preferredLanguage) form.append('preferredLanguage', preferredLanguage);
  if (sessionId) form.append('sessionId', sessionId);
  return apiClient('/discovery/analyze', { method: 'POST', body: form, signal, timeoutMs: 45000 });
}

export function validateDiscoveryImage(file) {
  if (!file) return 'Choose or capture an image first.';
  if (!DISCOVERY_ACCEPTED_IMAGE_TYPES.includes(file.type)) return 'Only JPEG, PNG, and WebP images are supported.';
  if (file.size > DISCOVERY_MAX_IMAGE_BYTES) return 'Image must be 5 MB or smaller.';
  return '';
}
