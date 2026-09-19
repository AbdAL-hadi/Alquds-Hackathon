import express from 'express';
import { MAP_FEATURES, PLACE_CATEGORIES, PLACE_INTERESTS, PLACE_TYPES } from '../models/constants.js';

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function validFilter(value, allowed) {
  return value === undefined || (typeof value === 'string' && allowed.includes(value));
}

function scalarQuery(value) {
  return value === undefined || typeof value === 'string';
}

function validCoordinate(value, minimum, maximum) {
  if (value === undefined) return true;
  const number = Number(value);
  return Number.isFinite(number) && number >= minimum && number <= maximum;
}

function validMapFlag(value) {
  return value === undefined || value === 'true';
}

export function createPlacesRouter({ isDatabaseReady, placeRepository }) {
  const router = express.Router();
  router.use(async (_req, res, next) => {
    try {
      if (!await isDatabaseReady()) return error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
      return next();
    } catch {
      return error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
    }
  });
  router.get('/', async (req, res) => {
    const { category, interest, type, feature, map, search, latitude, longitude, radius, published } = req.query;
    const coordinatesProvided = latitude !== undefined || longitude !== undefined || radius !== undefined;
    const validSearch = search === undefined || (typeof search === 'string' && search.trim().length <= 100);
    const validRadius = radius === undefined || (Number.isFinite(Number(radius)) && Number(radius) > 0 && Number(radius) <= 50000);
    const validPublished = published === undefined || published === 'true';
    if (
      !scalarQuery(category) || !scalarQuery(interest) || !scalarQuery(type) || !scalarQuery(feature) || !scalarQuery(map) || !scalarQuery(search)
      || !scalarQuery(latitude) || !scalarQuery(longitude) || !scalarQuery(radius) || !scalarQuery(published)
      || !validFilter(category, PLACE_CATEGORIES) || !validFilter(interest, PLACE_INTERESTS) || !validFilter(feature, MAP_FEATURES)
      || !(type === undefined || (typeof type === 'string' && (PLACE_TYPES.includes(type) || PLACE_CATEGORIES.includes(type))))
      || !validMapFlag(map)
      || !validSearch || !validPublished || !validCoordinate(latitude, -90, 90) || !validCoordinate(longitude, -180, 180)
      || !validRadius || (coordinatesProvided && (latitude === undefined || longitude === undefined))
    ) {
      return error(res, 400, 'INVALID_FILTER', 'Invalid place filter');
    }
    return res.json(await placeRepository.listPublished({
      category,
      interest,
      type,
      feature,
      map: map === 'true',
      search: search?.trim() || undefined,
      latitude: latitude === undefined ? undefined : Number(latitude),
      longitude: longitude === undefined ? undefined : Number(longitude),
      radius: radius === undefined ? 2000 : Number(radius),
    }));
  });
  router.get('/:id', async (req, res) => {
    const identifier = String(req.params.id || '').trim().toLowerCase();
    if (!/^(?:[a-f\d]{24}|[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(identifier)) {
      return error(res, 400, 'INVALID_PLACE_ID', 'Invalid place id or slug');
    }
    const finder = placeRepository.findPublishedByIdentifier || placeRepository.findPublishedById;
    const result = await finder(identifier);
    if (!result) return error(res, 404, 'PLACE_NOT_FOUND', 'Place not found');
    return res.json(result);
  });
  return router;
}
