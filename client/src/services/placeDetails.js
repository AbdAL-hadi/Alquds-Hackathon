import { getPlace } from '../placesApi.js';

const successfulDetailsCache = new Map();
const inFlightRequests = new Map();

export function loadPlaceDetails(placeId) {
  if (successfulDetailsCache.has(placeId)) return Promise.resolve(successfulDetailsCache.get(placeId));
  if (inFlightRequests.has(placeId)) return inFlightRequests.get(placeId);

  const request = getPlace(placeId).then(response => {
    const details = response?.data;
    if (!details) return null;
    if (typeof details !== 'object' || !details.id) return null;
    successfulDetailsCache.set(placeId, details);
    return details;
  }).finally(() => {
    inFlightRequests.delete(placeId);
  });
  inFlightRequests.set(placeId, request);
  return request;
}

export function clearPlaceDetailsCache() {
  successfulDetailsCache.clear();
  inFlightRequests.clear();
}
