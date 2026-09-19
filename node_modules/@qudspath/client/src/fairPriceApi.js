import { apiClient } from './apiClient.js';
import { validateDiscoveryImage } from './discoveryApi.js';

export { validateDiscoveryImage as validateFairPriceImage };

export function analyzeFairPriceImage({ image, signal } = {}) {
  const form = new FormData();
  form.append('image', image);
  return apiClient('/vision/fair-price', { method: 'POST', body: form, signal, timeoutMs: 45000 });
}
