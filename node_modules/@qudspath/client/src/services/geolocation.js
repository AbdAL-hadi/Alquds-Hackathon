export const GEOLOCATION_ERRORS = Object.freeze({
  UNSUPPORTED: 'unsupported',
  PERMISSION_DENIED: 'permission_denied',
  POSITION_UNAVAILABLE: 'position_unavailable',
  TIMEOUT: 'timeout',
  UNKNOWN: 'unknown',
});

function normalizePosition(position) {
  return {
    longitude: position.coords.longitude,
    latitude: position.coords.latitude,
    accuracyMeters: Number.isFinite(position.coords.accuracy) ? Math.round(position.coords.accuracy) : null,
    capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
  };
}

function normalizeError(error) {
  if (!error) return { code: GEOLOCATION_ERRORS.UNKNOWN, message: 'Location is not available.' };
  if (error.code === 1) return { code: GEOLOCATION_ERRORS.PERMISSION_DENIED, message: 'Location permission was denied. Choose a starting point manually.' };
  if (error.code === 2) return { code: GEOLOCATION_ERRORS.POSITION_UNAVAILABLE, message: 'Your current location is unavailable. Choose a starting point manually.' };
  if (error.code === 3) return { code: GEOLOCATION_ERRORS.TIMEOUT, message: 'Location request timed out. Try again or choose manually.' };
  return { code: GEOLOCATION_ERRORS.UNKNOWN, message: 'Location is not available.' };
}

export function getCurrentLocation(options = {}) {
  if (!navigator.geolocation) {
    return Promise.reject({ code: GEOLOCATION_ERRORS.UNSUPPORTED, message: 'This browser does not support location services.' });
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      position => resolve(normalizePosition(position)),
      error => reject(normalizeError(error)),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000, ...options },
    );
  });
}

export function watchLocation(onPosition, onError, options = {}) {
  if (!navigator.geolocation) {
    onError?.({ code: GEOLOCATION_ERRORS.UNSUPPORTED, message: 'This browser does not support location services.' });
    return () => {};
  }
  const watchId = navigator.geolocation.watchPosition(
    position => onPosition(normalizePosition(position)),
    error => onError?.(normalizeError(error)),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000, ...options },
  );
  return () => navigator.geolocation.clearWatch(watchId);
}

export function distanceMeters(a, b) {
  if (!a || !b) return null;
  const toRad = value => (value * Math.PI) / 180;
  const radius = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(h));
}
