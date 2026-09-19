export const SUPPORTED_ORS_PROFILES = Object.freeze(['foot-walking']);

export class OrsServiceError extends Error {
  constructor(code, message, status = 502) {
    super(message);
    this.name = 'OrsServiceError';
    this.code = code;
    this.status = status;
  }
}

export function isValidCoordinatePair(value) {
  return Array.isArray(value)
    && value.length === 2
    && Number.isFinite(value[0])
    && value[0] >= -180
    && value[0] <= 180
    && Number.isFinite(value[1])
    && value[1] >= -90
    && value[1] <= 90;
}

export function coordinateObjectToPair(value) {
  if (!value || typeof value !== 'object') return null;
  const longitude = Number(value.longitude);
  const latitude = Number(value.latitude);
  const pair = [longitude, latitude];
  return isValidCoordinatePair(pair) ? pair : null;
}

function normalizeInstructions(feature) {
  const segments = feature?.properties?.segments || [];
  return segments.flatMap((segment, segmentIndex) => (segment.steps || []).map((step, stepIndex) => ({
    instruction: step.instruction || '',
    distanceMeters: Number.isFinite(step.distance) ? step.distance : null,
    durationSeconds: Number.isFinite(step.duration) ? step.duration : null,
    type: Number.isInteger(step.type) ? step.type : null,
    wayPoints: Array.isArray(step.way_points) ? step.way_points : [],
    segmentIndex,
    stepIndex,
  }))).filter(step => step.instruction);
}

function normalizeSegments(feature) {
  return (feature?.properties?.segments || []).map((segment, index) => ({
    index,
    distanceMeters: Number.isFinite(segment.distance) ? segment.distance : null,
    durationSeconds: Number.isFinite(segment.duration) ? segment.duration : null,
    steps: (segment.steps || []).map(step => ({
      instruction: step.instruction || '',
      distanceMeters: Number.isFinite(step.distance) ? step.distance : null,
      durationSeconds: Number.isFinite(step.duration) ? step.duration : null,
      wayPoints: Array.isArray(step.way_points) ? step.way_points : [],
    })),
  }));
}

function normalizeResponse(payload) {
  const feature = payload?.features?.[0];
  const summary = feature?.properties?.summary || {};
  const geometry = feature?.geometry;
  if (!feature || geometry?.type !== 'LineString' || !isValidLineString(geometry)) {
    throw new OrsServiceError('ORS_BAD_RESPONSE', 'Route provider returned an unusable route', 502);
  }
  return {
    distanceMeters: Number.isFinite(summary.distance) ? summary.distance : 0,
    durationSeconds: Number.isFinite(summary.duration) ? summary.duration : 0,
    geometry,
    segments: normalizeSegments(feature),
    instructions: normalizeInstructions(feature),
    source: 'openrouteservice',
  };
}

function isValidLineString(geometry) {
  return Array.isArray(geometry.coordinates)
    && geometry.coordinates.length >= 2
    && geometry.coordinates.every(isValidCoordinatePair);
}

function providerStatusError(status) {
  if (status === 401 || status === 403) return new OrsServiceError('ORS_AUTH_FAILED', 'Route provider authentication failed', 502);
  if (status === 404) return new OrsServiceError('ORS_ROUTE_NOT_FOUND', 'Walking route was not found', 404);
  if (status === 429) return new OrsServiceError('ORS_RATE_LIMITED', 'Live routing is temporarily rate limited', 429);
  if (status >= 500) return new OrsServiceError('ORS_UNAVAILABLE', 'Live routing is temporarily unavailable', 502);
  return new OrsServiceError('ORS_REQUEST_FAILED', 'Live routing request failed', 502);
}

export function createOrsService(config = {}, { fetchImpl = globalThis.fetch } = {}) {
  const baseUrl = String(config.orsBaseUrl || 'https://api.openrouteservice.org').replace(/\/+$/, '');
  const apiKey = config.orsApiKey || '';
  const defaultProfile = config.orsProfile || 'foot-walking';
  const timeoutMs = config.orsTimeoutMs || 10000;

  return Object.freeze({
    async getDirections({ start, end, waypoints = [], profile = defaultProfile } = {}) {
      if (!apiKey) throw new OrsServiceError('ORS_NOT_CONFIGURED', 'Live routing is not configured', 503);
      if (!SUPPORTED_ORS_PROFILES.includes(profile)) throw new OrsServiceError('ORS_PROFILE_UNSUPPORTED', 'Unsupported walking profile', 400);
      const coordinates = [start, ...waypoints, end];
      if (!coordinates.every(isValidCoordinatePair)) {
        throw new OrsServiceError('ORS_INVALID_COORDINATES', 'Coordinates must be [longitude, latitude] within valid bounds', 400);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(`${baseUrl}/v2/directions/${profile}/geojson`, {
          method: 'POST',
          headers: {
            Authorization: apiKey,
            'Content-Type': 'application/json',
            Accept: 'application/geo+json, application/json',
          },
          body: JSON.stringify({
            coordinates,
            instructions: true,
            geometry: true,
          }),
          signal: controller.signal,
        });
        if (!response.ok) throw providerStatusError(response.status);
        return normalizeResponse(await response.json());
      } catch (error) {
        if (error instanceof OrsServiceError) throw error;
        if (error?.name === 'AbortError') throw new OrsServiceError('ORS_TIMEOUT', 'Live routing timed out', 504);
        throw new OrsServiceError('ORS_UNAVAILABLE', 'Live routing is temporarily unavailable', 502);
      } finally {
        clearTimeout(timer);
      }
    },
  });
}
