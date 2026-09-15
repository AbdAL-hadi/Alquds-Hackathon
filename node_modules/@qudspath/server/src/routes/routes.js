import express from 'express';
import { coordinateObjectToPair, OrsServiceError, SUPPORTED_ORS_PROFILES } from '../services/orsService.js';

function error(res, status, code, message, details) {
  return res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
}

function parseRouteRequest(body = {}) {
  const profile = typeof body.profile === 'string' ? body.profile : 'foot-walking';
  const start = coordinateObjectToPair(body.start);
  const end = coordinateObjectToPair(body.end);
  const waypoints = Array.isArray(body.waypoints) ? body.waypoints.map(coordinateObjectToPair) : [];
  const errors = [];
  if (!SUPPORTED_ORS_PROFILES.includes(profile)) errors.push({ field: 'profile', message: 'Unsupported routing profile' });
  if (!start) errors.push({ field: 'start', message: 'Start coordinates are invalid' });
  if (!end) errors.push({ field: 'end', message: 'End coordinates are invalid' });
  if (waypoints.some(item => !item)) errors.push({ field: 'waypoints', message: 'Waypoint coordinates are invalid' });
  if (errors.length) return { errors };
  return { start, end, waypoints, profile };
}

export function createRoutesRouter({ routeService }) {
  const router = express.Router();

  router.post('/directions', async (req, res) => {
    const parsed = parseRouteRequest(req.body);
    if (parsed.errors) {
      return error(res, 400, 'INVALID_DIRECTIONS_REQUEST', 'Invalid route request', parsed.errors);
    }
    try {
      const route = await routeService.getDirections(parsed);
      return res.status(200).json({
        data: {
          profile: parsed.profile,
          ...route,
        },
      });
    } catch (err) {
      if (err instanceof OrsServiceError) {
        return error(res, err.status, err.code, err.message);
      }
      return error(res, 502, 'ROUTE_PROVIDER_UNAVAILABLE', 'Live routing is temporarily unavailable');
    }
  });

  return router;
}
