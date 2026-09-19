const ROUTE_LANGUAGES = ['ar', 'en'];
const ROUTE_STATUSES = ['draft', 'published', 'archived'];
const ROUTE_VISIBILITIES = ['public', 'private'];
const OBJECT_ID = /^[a-f\d]{24}$/i;

function id(value) {
  return value == null ? null : String(value);
}

function validObjectId(value) {
  return typeof value === 'string' && OBJECT_ID.test(value);
}

function unique(values) {
  return [...new Set(values)];
}

function text(value, { required = false, max = 2000 } = {}) {
  if (value === undefined) return { value: undefined };
  if (value === null && !required) return { value: null };
  if (typeof value !== 'string') return { error: 'must be text' };
  const trimmed = value.trim();
  if (required && !trimmed) return { error: 'is required' };
  if (trimmed.length > max) return { error: `must be ${max} characters or fewer` };
  return { value: trimmed || null };
}

function normalizeLanguages(value) {
  if (!Array.isArray(value)) return { error: 'languages must be an array' };
  const languages = unique(value.filter(item => typeof item === 'string').map(item => item.trim().toLowerCase()).filter(Boolean));
  if (!languages.length) return { error: 'At least one language is required' };
  const unknown = languages.find(language => !ROUTE_LANGUAGES.includes(language));
  if (unknown) return { error: `Unsupported language: ${unknown}` };
  return { value: languages };
}

function point(value) {
  const coordinates = Array.isArray(value?.coordinates)
    ? value.coordinates
    : [Number(value?.longitude), Number(value?.latitude)];
  const pair = coordinates.map(Number);
  if (
    pair.length !== 2
    || !Number.isFinite(pair[0])
    || pair[0] < -180
    || pair[0] > 180
    || !Number.isFinite(pair[1])
    || pair[1] < -90
    || pair[1] > 90
  ) return null;
  return { type: 'Point', coordinates: pair };
}

function pointPair(value) {
  return Array.isArray(value?.coordinates) && value.coordinates.length === 2 ? value.coordinates : null;
}

function error(field, message) {
  return { field, message };
}

function normalizeStops(value) {
  if (value === undefined) return { value: undefined };
  if (!Array.isArray(value)) return { errors: [error('stops', 'Stops must be an array')] };
  if (value.length > 12) return { errors: [error('stops', 'Guide routes can have at most 12 stops')] };
  const errors = [];
  const seen = new Set();
  const stops = value.map((stop, index) => {
    const placeId = id(stop?.placeId);
    if (!validObjectId(placeId)) errors.push(error(`stops.${index}.placeId`, 'A valid placeId is required'));
    if (seen.has(placeId)) errors.push(error('stops', 'Duplicate place stops are not allowed'));
    seen.add(placeId);
    const guideNotes = text(stop?.guideNotes, { max: 1000 });
    if (guideNotes.error) errors.push(error(`stops.${index}.guideNotes`, guideNotes.error));
    return { placeId, guideNotes: guideNotes.value ?? null };
  });
  return errors.length ? { errors } : { value: stops };
}

function normalizeMeetingPoint(value) {
  if (value === undefined) return { value: undefined };
  if (value === null) return { value: null };
  const type = value?.type;
  if (!['place', 'custom'].includes(type)) return { errors: [error('meetingPoint.type', 'Meeting point type must be place or custom')] };
  if (type === 'place') {
    const placeId = id(value.placeId);
    if (!validObjectId(placeId)) return { errors: [error('meetingPoint.placeId', 'A valid meeting placeId is required')] };
    return { value: { type, placeId, name: null, location: null } };
  }
  const name = text(value.name, { required: true, max: 120 });
  const location = point(value.location);
  const errors = [];
  if (name.error) errors.push(error('meetingPoint.name', name.error));
  if (!location) errors.push(error('meetingPoint.location', 'Custom meeting point must use valid coordinates'));
  return errors.length ? { errors } : { value: { type, placeId: null, name: name.value, location } };
}

function presentMeetingPoint(meetingPoint) {
  if (!meetingPoint) return null;
  return {
    type: meetingPoint.type,
    placeId: id(meetingPoint.placeId),
    name: meetingPoint.name || null,
    location: meetingPoint.location || null,
  };
}

function presentGuideRoute(route) {
  return {
    id: id(route._id),
    guideId: id(route.guideId),
    title: route.title,
    description: route.description || null,
    languages: route.languages || [],
    stops: (route.stops || []).map(stop => ({
      placeId: id(stop.placeId),
      guideNotes: stop.guideNotes || null,
    })),
    meetingPoint: presentMeetingPoint(route.meetingPoint),
    geometry: route.geometry || null,
    distanceMeters: route.distanceMeters ?? null,
    durationSeconds: route.durationSeconds ?? null,
    routeSource: route.routeSource || null,
    routeUpdatedAt: route.routeUpdatedAt || null,
    status: route.status,
    visibility: route.visibility,
    publishedAt: route.publishedAt || null,
    createdAt: route.createdAt,
    updatedAt: route.updatedAt,
  };
}

async function placeMap(Place, ids) {
  const cleanIds = unique(ids.map(id).filter(validObjectId));
  const places = cleanIds.length ? await Place.find({ _id: { $in: cleanIds } }).select('_id location').lean() : [];
  return new Map(places.map(place => [id(place._id), place]));
}

function stopPlaceIds(route) {
  return (route.stops || []).map(stop => id(stop.placeId)).filter(Boolean);
}

async function validatePlaces(Place, { stops, meetingPoint }, { requireComplete = false, action = 'Publishing' } = {}) {
  const errors = [];
  const stopIds = stopPlaceIds({ stops });
  if (requireComplete && (stopIds.length < 2 || stopIds.length > 12)) {
    errors.push(error('stops', `${action} requires 2 to 12 stops`));
  }
  if (new Set(stopIds).size !== stopIds.length) errors.push(error('stops', 'Duplicate place stops are not allowed'));
  if (requireComplete && !meetingPoint) errors.push(error('meetingPoint', 'Meeting point is required'));

  const neededIds = [...stopIds, meetingPoint?.type === 'place' ? id(meetingPoint.placeId) : null].filter(Boolean);
  const places = await placeMap(Place, neededIds);
  for (const stopId of stopIds) if (!places.has(stopId)) errors.push(error('stops.placeId', 'Every stop must reference an existing place'));
  if (meetingPoint?.type === 'place' && !places.has(id(meetingPoint.placeId))) {
    errors.push(error('meetingPoint.placeId', 'Meeting point place must exist'));
  }
  if (meetingPoint?.type === 'custom' && !point(meetingPoint.location)) {
    errors.push(error('meetingPoint.location', 'Custom meeting point must use valid coordinates'));
  }
  return errors.length ? { errors } : { places };
}

function isVerifiedGuide(user) {
  return user?.role === 'tour_guide' && user?.guideProfile?.verificationStatus === 'verified';
}

async function routeGeometry(route, places, routeService) {
  if (!routeService?.getDirections) return { error: 'ROUTE_UNAVAILABLE' };
  const start = route.meetingPoint.type === 'place'
    ? pointPair(places.get(id(route.meetingPoint.placeId))?.location)
    : pointPair(route.meetingPoint.location);
  const stopPairs = route.stops.map(stop => pointPair(places.get(id(stop.placeId))?.location)).filter(Boolean);
  const end = stopPairs.at(-1);
  if (!start || !end || stopPairs.length !== route.stops.length) return { error: 'ROUTE_UNAVAILABLE' };
  try {
    const liveRoute = await routeService.getDirections({
      start,
      end,
      waypoints: stopPairs.slice(0, -1),
      profile: 'foot-walking',
    });
    return { data: liveRoute };
  } catch (err) {
    return { error: 'ROUTE_UNAVAILABLE', providerCode: err?.code || null };
  }
}

export function createGuideRouteRepository(models) {
  const { GuideRoute, Place } = models;

  return Object.freeze({
    async create(guideId, payload = {}) {
      const title = text(payload.title, { required: true, max: 120 });
      const description = text(payload.description, { max: 2000 });
      const languages = normalizeLanguages(payload.languages);
      const stops = normalizeStops(payload.stops ?? []);
      const meetingPoint = normalizeMeetingPoint(payload.meetingPoint ?? null);
      const visibility = payload.visibility === undefined ? 'private' : payload.visibility;
      const errors = [];
      if (title.error) errors.push(error('title', title.error));
      if (description.error) errors.push(error('description', description.error));
      if (languages.error) errors.push(error('languages', languages.error));
      if (stops.errors) errors.push(...stops.errors);
      if (meetingPoint.errors) errors.push(...meetingPoint.errors);
      if (!ROUTE_VISIBILITIES.includes(visibility)) errors.push(error('visibility', 'Visibility must be public or private'));
      if (!errors.length) {
        const placeValidation = await validatePlaces(Place, { stops: stops.value, meetingPoint: meetingPoint.value });
        if (placeValidation.errors) errors.push(...placeValidation.errors);
      }
      if (errors.length) return { error: 'INVALID_INPUT', details: errors };
      const route = await GuideRoute.create({
        guideId,
        title: title.value,
        description: description.value,
        languages: languages.value,
        stops: stops.value,
        meetingPoint: meetingPoint.value,
        visibility,
        status: 'draft',
      });
      return { data: presentGuideRoute(route.toObject()) };
    },

    async list(guideId, filters = {}) {
      const query = { guideId };
      if (filters.status !== undefined) {
        if (!ROUTE_STATUSES.includes(filters.status)) return { error: 'INVALID_QUERY', details: [error('status', 'Invalid status filter')] };
        query.status = filters.status;
      }
      if (filters.visibility !== undefined) {
        if (!ROUTE_VISIBILITIES.includes(filters.visibility)) return { error: 'INVALID_QUERY', details: [error('visibility', 'Invalid visibility filter')] };
        query.visibility = filters.visibility;
      }
      const routes = await GuideRoute.find(query).sort({ updatedAt: -1, _id: -1 }).lean();
      return { data: routes.map(presentGuideRoute), meta: { count: routes.length } };
    },

    async findById(routeId, guideId) {
      const route = await GuideRoute.findOne({ _id: routeId, guideId }).lean();
      return route ? { data: presentGuideRoute(route) } : { error: 'NOT_FOUND' };
    },

    async update(routeId, guideId, payload = {}) {
      const route = await GuideRoute.findOne({ _id: routeId, guideId });
      if (!route) return { error: 'NOT_FOUND' };
      if (route.status === 'archived') return { error: 'ARCHIVED_READ_ONLY' };
      const updates = {};
      const errors = [];
      if (payload.title !== undefined) {
        const title = text(payload.title, { required: true, max: 120 });
        if (title.error) errors.push(error('title', title.error));
        else updates.title = title.value;
      }
      if (payload.description !== undefined) {
        const description = text(payload.description, { max: 2000 });
        if (description.error) errors.push(error('description', description.error));
        else updates.description = description.value;
      }
      if (payload.languages !== undefined) {
        const languages = normalizeLanguages(payload.languages);
        if (languages.error) errors.push(error('languages', languages.error));
        else updates.languages = languages.value;
      }
      if (payload.visibility !== undefined) {
        if (!ROUTE_VISIBILITIES.includes(payload.visibility)) errors.push(error('visibility', 'Visibility must be public or private'));
        else updates.visibility = payload.visibility;
      }
      if (payload.stops !== undefined) {
        const stops = normalizeStops(payload.stops);
        if (stops.errors) errors.push(...stops.errors);
        else updates.stops = stops.value;
      }
      if (payload.meetingPoint !== undefined) {
        const meetingPoint = normalizeMeetingPoint(payload.meetingPoint);
        if (meetingPoint.errors) errors.push(...meetingPoint.errors);
        else updates.meetingPoint = meetingPoint.value;
      }
      if (!errors.length && (updates.stops !== undefined || updates.meetingPoint !== undefined)) {
        const placeValidation = await validatePlaces(Place, {
          stops: updates.stops ?? route.stops,
          meetingPoint: updates.meetingPoint === undefined ? route.meetingPoint : updates.meetingPoint,
        });
        if (placeValidation.errors) errors.push(...placeValidation.errors);
      }
      if (errors.length) return { error: 'INVALID_INPUT', details: errors };
      Object.assign(route, updates);
      if (updates.stops !== undefined || updates.meetingPoint !== undefined) {
        route.geometry = null;
        route.distanceMeters = null;
        route.durationSeconds = null;
        route.routeSource = null;
        route.routeUpdatedAt = null;
      }
      await route.save();
      return { data: presentGuideRoute(route.toObject()) };
    },

    async publish(routeId, guideId, user, routeService) {
      if (!isVerifiedGuide(user)) return { error: 'UNVERIFIED_GUIDE' };
      const route = await GuideRoute.findOne({ _id: routeId, guideId });
      if (!route) return { error: 'NOT_FOUND' };
      if (route.status === 'archived') return { error: 'ARCHIVED_READ_ONLY' };
      const validation = await validatePlaces(Place, route.toObject(), { requireComplete: true });
      if (validation.errors) return { error: 'INVALID_INPUT', details: validation.errors };
      const geometry = await routeGeometry(route.toObject(), validation.places, routeService);
      if (geometry.error) return { error: 'ROUTE_UNAVAILABLE', providerCode: geometry.providerCode };
      const now = new Date();
      route.geometry = geometry.data.geometry;
      route.distanceMeters = Math.round(geometry.data.distanceMeters);
      route.durationSeconds = Math.round(geometry.data.durationSeconds);
      route.routeSource = geometry.data.source;
      route.routeUpdatedAt = now;
      route.status = 'published';
      route.publishedAt ||= now;
      await route.save();
      return { data: presentGuideRoute(route.toObject()) };
    },

    async preview(routeId, guideId, routeService) {
      const route = await GuideRoute.findOne({ _id: routeId, guideId });
      if (!route) return { error: 'NOT_FOUND' };
      if (route.status === 'archived') return { error: 'ARCHIVED_READ_ONLY' };
      const validation = await validatePlaces(Place, route.toObject(), { requireComplete: true, action: 'Preview' });
      if (validation.errors) return { error: 'INVALID_INPUT', details: validation.errors };
      const geometry = await routeGeometry(route.toObject(), validation.places, routeService);
      if (geometry.error) return { error: 'ROUTE_UNAVAILABLE', providerCode: geometry.providerCode };
      route.geometry = geometry.data.geometry;
      route.distanceMeters = Math.round(geometry.data.distanceMeters);
      route.durationSeconds = Math.round(geometry.data.durationSeconds);
      route.routeSource = geometry.data.source || null;
      route.routeUpdatedAt = new Date();
      await route.save();
      return { data: presentGuideRoute(route.toObject()) };
    },

    async archive(routeId, guideId) {
      const route = await GuideRoute.findOneAndUpdate(
        { _id: routeId, guideId },
        { $set: { status: 'archived' } },
        { returnDocument: 'after', runValidators: true },
      ).lean();
      return route ? { data: presentGuideRoute(route) } : { error: 'NOT_FOUND' };
    },

    async delete(routeId, guideId) {
      const route = await GuideRoute.findOne({ _id: routeId, guideId }).lean();
      if (!route) return { error: 'NOT_FOUND' };
      if (route.status !== 'draft') return { error: 'CANNOT_DELETE' };
      await GuideRoute.deleteOne({ _id: routeId, guideId });
      return { data: { id: id(route._id), deleted: true } };
    },
  });
}
