import { randomInt } from 'node:crypto';

const SESSION_STATUSES = ['scheduled', 'live', 'ended', 'cancelled'];
const SESSION_VISIBILITIES = ['public', 'private'];
const OBJECT_ID = /^[a-f\d]{24}$/i;
const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const JOIN_CODE_LENGTH = 6;
const JOIN_CODE_RETRIES = 8;

function id(value) {
  return value == null ? null : String(value);
}

function validObjectId(value) {
  return typeof value === 'string' && OBJECT_ID.test(value);
}

function error(field, message) {
  return { field, message };
}

export function createJoinCode() {
  let code = '';
  for (let index = 0; index < JOIN_CODE_LENGTH; index += 1) {
    code += JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)];
  }
  return code;
}

function isDuplicateKey(err) {
  return err?.code === 11000;
}

function isVerifiedGuide(user) {
  return user?.role === 'tour_guide' && user?.guideProfile?.verificationStatus === 'verified';
}

function normalizeDate(value, field) {
  if (value === undefined) return { value: undefined };
  if (value === null) return { value: null };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { error: error(field, `${field} must be a valid date`) };
  return { value: date };
}

function normalizeMaxParticipants(value) {
  if (value === undefined) return { value: undefined };
  if (!Number.isInteger(value) || value < 1 || value > 50) {
    return { error: error('maxParticipants', 'maxParticipants must be an integer from 1 to 50') };
  }
  return { value };
}

function normalizeVisibility(value, routeVisibility) {
  const visibility = value === undefined ? routeVisibility : value;
  if (!SESSION_VISIBILITIES.includes(visibility)) return { error: error('visibility', 'Visibility must be public or private') };
  if (routeVisibility === 'private' && visibility === 'public') {
    return { error: error('visibility', 'Private guide routes can only create private sessions') };
  }
  return { value: visibility };
}

function hasGeometry(route) {
  return route?.geometry?.type === 'LineString'
    && Array.isArray(route.geometry.coordinates)
    && route.geometry.coordinates.length >= 2
    && Number.isFinite(route.distanceMeters)
    && Number.isFinite(route.durationSeconds);
}

async function sessionReadyErrors(Place, route) {
  const errors = [];
  const stops = route?.stops || [];
  if (stops.length < 2) errors.push(error('stops', 'A session requires at least two stops'));
  if (!route?.meetingPoint) errors.push(error('meetingPoint', 'Meeting point is required'));
  if (!hasGeometry(route)) errors.push(error('geometry', 'Preview or publish the route again before creating a session'));

  const ids = [
    ...stops.map(stop => id(stop.placeId)),
    route?.meetingPoint?.type === 'place' ? id(route.meetingPoint.placeId) : null,
  ].filter(Boolean);
  const uniqueIds = [...new Set(ids.filter(validObjectId))];
  if (uniqueIds.length !== ids.length) errors.push(error('stops.placeId', 'Every stop and place meeting point must reference a valid place'));
  if (route?.meetingPoint?.type === 'custom' && !route.meetingPoint.location) {
    errors.push(error('meetingPoint.location', 'Custom meeting point must use valid coordinates'));
  }
  if (uniqueIds.length) {
    const count = await Place.countDocuments({ _id: { $in: uniqueIds } });
    if (count !== uniqueIds.length) errors.push(error('placeId', 'Every stop and place meeting point must reference an existing place'));
  }
  return errors;
}

function snapshot(route) {
  return {
    title: route.title,
    description: route.description || null,
    languages: route.languages || [],
    stops: (route.stops || []).map(stop => ({
      placeId: stop.placeId,
      guideNotes: stop.guideNotes || null,
    })),
    meetingPoint: route.meetingPoint,
    geometry: route.geometry,
    distanceMeters: route.distanceMeters,
    durationSeconds: route.durationSeconds,
    routeSource: route.routeSource || null,
    routeVisibility: route.visibility,
  };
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

function presentSnapshot(routeSnapshot) {
  return {
    title: routeSnapshot.title,
    description: routeSnapshot.description || null,
    languages: routeSnapshot.languages || [],
    stops: (routeSnapshot.stops || []).map(stop => ({
      placeId: id(stop.placeId),
      guideNotes: stop.guideNotes || null,
    })),
    meetingPoint: presentMeetingPoint(routeSnapshot.meetingPoint),
    geometry: routeSnapshot.geometry || null,
    distanceMeters: routeSnapshot.distanceMeters ?? null,
    durationSeconds: routeSnapshot.durationSeconds ?? null,
    routeSource: routeSnapshot.routeSource || null,
    routeVisibility: routeSnapshot.routeVisibility,
  };
}

function presentGuideSession(session) {
  return {
    id: id(session._id),
    guideRouteId: id(session.guideRouteId),
    routeSnapshot: presentSnapshot(session.routeSnapshot),
    joinCode: session.joinCode,
    visibility: session.visibility,
    status: session.status,
    scheduledAt: session.scheduledAt || null,
    maxParticipants: session.maxParticipants,
    participantCount: (session.participants || []).length,
    currentStopIndex: session.currentStopIndex ?? null,
    startedAt: session.startedAt || null,
    endedAt: session.endedAt || null,
    cancelledAt: session.cancelledAt || null,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
  };
}

export function createGuideSessionRepository(models, { generateJoinCode = createJoinCode } = {}) {
  const { GuideSession, GuideRoute, Place } = models;

  async function createWithJoinCode(doc) {
    for (let attempt = 0; attempt < JOIN_CODE_RETRIES; attempt += 1) {
      try {
        return await GuideSession.create({ ...doc, joinCode: generateJoinCode() });
      } catch (err) {
        if (!isDuplicateKey(err)) throw err;
      }
    }
    return null;
  }

  return Object.freeze({
    async create(guideId, user, payload = {}) {
      if (!isVerifiedGuide(user)) return { error: 'GUIDE_NOT_VERIFIED' };
      const routeId = id(payload.guideRouteId);
      if (!validObjectId(routeId)) return { error: 'INVALID_INPUT', details: [error('guideRouteId', 'A valid guideRouteId is required')] };

      const route = await GuideRoute.findOne({ _id: routeId, guideId }).lean();
      if (!route) return { error: 'GUIDE_ROUTE_NOT_FOUND' };
      if (route.status !== 'published') return { error: 'GUIDE_ROUTE_NOT_PUBLISHED' };

      const scheduledAt = normalizeDate(payload.scheduledAt, 'scheduledAt');
      const maxParticipants = normalizeMaxParticipants(payload.maxParticipants);
      const visibility = normalizeVisibility(payload.visibility, route.visibility);
      const errors = [
        scheduledAt.error,
        maxParticipants.error,
        visibility.error,
        ...await sessionReadyErrors(Place, route),
      ].filter(Boolean);
      if (errors.length) return { error: 'INVALID_INPUT', details: errors };

      const session = await createWithJoinCode({
        guideId,
        guideRouteId: route._id,
        routeSnapshot: snapshot(route),
        visibility: visibility.value,
        status: 'scheduled',
        scheduledAt: scheduledAt.value ?? null,
        maxParticipants: maxParticipants.value ?? 20,
        participants: [],
        currentStopIndex: null,
        startedAt: null,
        endedAt: null,
        cancelledAt: null,
      });
      if (!session) return { error: 'JOIN_CODE_GENERATION_FAILED' };
      return { data: presentGuideSession(session.toObject()) };
    },

    async list(guideId, filters = {}) {
      const query = { guideId };
      if (filters.status !== undefined) {
        if (!SESSION_STATUSES.includes(filters.status)) return { error: 'INVALID_QUERY', details: [error('status', 'Invalid status filter')] };
        query.status = filters.status;
      }
      if (filters.visibility !== undefined) {
        if (!SESSION_VISIBILITIES.includes(filters.visibility)) return { error: 'INVALID_QUERY', details: [error('visibility', 'Invalid visibility filter')] };
        query.visibility = filters.visibility;
      }
      const sessions = await GuideSession.find(query).sort({ scheduledAt: 1, createdAt: -1, _id: -1 }).lean();
      return { data: sessions.map(presentGuideSession), meta: { count: sessions.length } };
    },

    async findById(sessionId, guideId) {
      const session = await GuideSession.findOne({ _id: sessionId, guideId }).lean();
      return session ? { data: presentGuideSession(session) } : { error: 'GUIDE_SESSION_NOT_FOUND' };
    },

    async update(sessionId, guideId, payload = {}) {
      const session = await GuideSession.findOne({ _id: sessionId, guideId });
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      if (session.status !== 'scheduled') return { error: 'GUIDE_SESSION_NOT_EDITABLE' };

      const updates = {};
      const errors = [];
      if (payload.scheduledAt !== undefined) {
        const scheduledAt = normalizeDate(payload.scheduledAt, 'scheduledAt');
        if (scheduledAt.error) errors.push(scheduledAt.error);
        else updates.scheduledAt = scheduledAt.value;
      }
      if (payload.maxParticipants !== undefined) {
        const maxParticipants = normalizeMaxParticipants(payload.maxParticipants);
        if (maxParticipants.error) errors.push(maxParticipants.error);
        else updates.maxParticipants = maxParticipants.value;
      }
      if (payload.visibility !== undefined) {
        const visibility = normalizeVisibility(payload.visibility, session.routeSnapshot.routeVisibility);
        if (visibility.error) errors.push(visibility.error);
        else updates.visibility = visibility.value;
      }
      if (errors.length) return { error: 'INVALID_INPUT', details: errors };
      Object.assign(session, updates);
      await session.save();
      return { data: presentGuideSession(session.toObject()) };
    },

    async start(sessionId, guideId, user) {
      if (!isVerifiedGuide(user)) return { error: 'GUIDE_NOT_VERIFIED' };
      const session = await GuideSession.findOne({ _id: sessionId, guideId }).lean();
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      if (session.status !== 'scheduled') return { error: 'GUIDE_SESSION_CANNOT_START' };
      if (await GuideSession.exists({ guideId, status: 'live', _id: { $ne: session._id } })) return { error: 'GUIDE_ALREADY_HAS_LIVE_SESSION' };

      try {
        const updated = await GuideSession.findOneAndUpdate(
          { _id: sessionId, guideId, status: 'scheduled' },
          { $set: { status: 'live', startedAt: new Date(), currentStopIndex: 0 } },
          { new: true, runValidators: true },
        ).lean();
        return updated ? { data: presentGuideSession(updated) } : { error: 'GUIDE_SESSION_CANNOT_START' };
      } catch (err) {
        if (isDuplicateKey(err)) return { error: 'GUIDE_ALREADY_HAS_LIVE_SESSION' };
        throw err;
      }
    },

    async end(sessionId, guideId) {
      const session = await GuideSession.findOne({ _id: sessionId, guideId }).lean();
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      if (session.status !== 'live') return { error: 'GUIDE_SESSION_CANNOT_END' };
      const updated = await GuideSession.findOneAndUpdate(
        { _id: sessionId, guideId, status: 'live' },
        { $set: { status: 'ended', endedAt: new Date() } },
        { new: true, runValidators: true },
      ).lean();
      return updated ? { data: presentGuideSession(updated) } : { error: 'GUIDE_SESSION_CANNOT_END' };
    },

    async cancel(sessionId, guideId) {
      const session = await GuideSession.findOne({ _id: sessionId, guideId }).lean();
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      if (session.status !== 'scheduled') return { error: 'GUIDE_SESSION_CANNOT_CANCEL' };
      const updated = await GuideSession.findOneAndUpdate(
        { _id: sessionId, guideId, status: 'scheduled' },
        { $set: { status: 'cancelled', cancelledAt: new Date() } },
        { new: true, runValidators: true },
      ).lean();
      return updated ? { data: presentGuideSession(updated) } : { error: 'GUIDE_SESSION_CANNOT_CANCEL' };
    },
  });
}
