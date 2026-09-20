import { randomInt } from 'node:crypto';

const SESSION_STATUSES = ['scheduled', 'live', 'ended', 'cancelled'];
const SESSION_VISIBILITIES = ['public', 'private'];
const OBJECT_ID = /^[a-f\d]{24}$/i;
const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const JOIN_CODE_LENGTH = 6;
const JOIN_CODE_RETRIES = 8;
const JOINABLE_STATUSES = ['scheduled', 'live'];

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

function normalizeJoinCode(value) {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z2-9]{6}$/.test(code) ? code : null;
}

function activeParticipants(participants = []) {
  return participants.filter(participant => participant.status === 'joined');
}

function alreadyJoined(session, userId) {
  return activeParticipants(session.participants).some(participant => id(participant.userId) === id(userId));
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

function presentGuideProfile(user) {
  const profile = user?.guideProfile || {};
  return {
    publicName: profile.publicName || user?.displayName || 'QudsPath guide',
    profilePhotoUrl: profile.profilePhotoUrl || null,
    bio: profile.bio || null,
    languages: profile.languages || [],
    yearsOfExperience: profile.yearsOfExperience ?? null,
    certification: profile.certification || null,
    verificationStatus: profile.verificationStatus || null,
  };
}

function presentPublicPlace(place) {
  if (!place) return null;
  return {
    id: id(place._id),
    slug: place.slug,
    name: place.name,
    description: place.description,
    imageUrl: place.imageUrl || null,
    location: place.location || null,
    placeType: place.placeType || 'attraction',
    category: place.category || null,
    visitMinutes: place.visitMinutes ?? null,
  };
}

async function participantPlaces(Place, routeSnapshot) {
  const ids = [
    ...(routeSnapshot?.stops || []).map(stop => id(stop.placeId)),
    routeSnapshot?.meetingPoint?.type === 'place' ? id(routeSnapshot.meetingPoint.placeId) : null,
  ].filter(validObjectId);
  const places = ids.length ? await Place.find({ _id: { $in: [...new Set(ids)] } }).select('_id slug name description imageUrl location placeType category visitMinutes').lean() : [];
  return new Map(places.map(place => [id(place._id), presentPublicPlace(place)]));
}

async function presentParticipantSession(session, { Place, User }, userId) {
  const routeSnapshot = session.routeSnapshot || {};
  const places = await participantPlaces(Place, routeSnapshot);
  const guide = await User.findById(session.guideId).select('displayName guideProfile').lean();
  const participantCount = activeParticipants(session.participants).length;
  const capacityRemaining = Math.max(0, (session.maxParticipants || 0) - participantCount);
  const meetingPoint = presentMeetingPoint(routeSnapshot.meetingPoint);
  const meetingPlace = meetingPoint?.type === 'place' ? places.get(id(meetingPoint.placeId)) || null : null;
  return {
    id: id(session._id),
    routeTitle: routeSnapshot.title,
    routeDescription: routeSnapshot.description || null,
    guide: presentGuideProfile(guide),
    status: session.status,
    scheduledAt: session.scheduledAt || null,
    startedAt: session.startedAt || null,
    endedAt: session.endedAt || null,
    cancelledAt: session.cancelledAt || null,
    visibility: session.visibility,
    meetingPoint: meetingPoint ? { ...meetingPoint, place: meetingPlace } : null,
    stopCount: (routeSnapshot.stops || []).length,
    stops: (routeSnapshot.stops || []).map(stop => ({
      placeId: id(stop.placeId),
      place: places.get(id(stop.placeId)) || null,
    })),
    geometry: routeSnapshot.geometry || null,
    routeSource: routeSnapshot.routeSource || null,
    distanceMeters: routeSnapshot.distanceMeters ?? null,
    durationSeconds: routeSnapshot.durationSeconds ?? null,
    currentStopIndex: session.currentStopIndex ?? null,
    participantCount,
    maxParticipants: session.maxParticipants,
    capacityRemaining,
    isFull: capacityRemaining <= 0,
    alreadyJoined: alreadyJoined(session, userId),
    languages: routeSnapshot.languages || [],
  };
}

async function presentPublicSession(session, models) {
  const data = await presentParticipantSession(session, models, null);
  delete data.alreadyJoined;
  delete data.currentStopIndex;
  return data;
}

function sortParticipantSessions(a, b) {
  if (a.status === 'live' && b.status !== 'live') return -1;
  if (b.status === 'live' && a.status !== 'live') return 1;
  if (a.status === 'scheduled' && b.status !== 'scheduled') return -1;
  if (b.status === 'scheduled' && a.status !== 'scheduled') return 1;
  const aTime = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.POSITIVE_INFINITY;
  const bTime = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.POSITIVE_INFINITY;
  if (aTime !== bTime) return aTime - bTime;
  return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
}

function sortPublicSessions(a, b) {
  if (a.status === 'live' && b.status !== 'live') return -1;
  if (b.status === 'live' && a.status !== 'live') return 1;
  const aTime = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.POSITIVE_INFINITY;
  const bTime = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.POSITIVE_INFINITY;
  if (aTime !== bTime) return aTime - bTime;
  const created = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
  return created || id(a._id).localeCompare(id(b._id));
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
  const participantCount = activeParticipants(session.participants || []).length;
  return {
    id: id(session._id),
    guideRouteId: id(session.guideRouteId),
    routeSnapshot: presentSnapshot(session.routeSnapshot),
    joinCode: session.joinCode,
    visibility: session.visibility,
    status: session.status,
    scheduledAt: session.scheduledAt || null,
    maxParticipants: session.maxParticipants,
    participantCount,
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

  const capacityFilter = {
    $expr: {
      $lt: [
        { $size: { $filter: { input: '$participants', as: 'participant', cond: { $eq: ['$$participant.status', 'joined'] } } } },
        '$maxParticipants',
      ],
    },
  };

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

  async function joinSession({ session, userId, baseFilter, latestQuery }) {
    if (!JOINABLE_STATUSES.includes(session.status)) return { error: 'GUIDE_SESSION_NOT_JOINABLE' };
    if (id(session.guideId) === id(userId)) return { error: 'GUIDE_CANNOT_JOIN_OWN_SESSION' };
    if (alreadyJoined(session, userId)) return { data: await presentParticipantSession(session, models, userId) };
    if (activeParticipants(session.participants).length >= session.maxParticipants) return { error: 'GUIDE_SESSION_FULL' };

    const now = new Date();
    const userRecord = (session.participants || []).find(participant => id(participant.userId) === id(userId));
    const joinFilter = { ...baseFilter, status: { $in: JOINABLE_STATUSES }, guideId: { $ne: userId }, ...capacityFilter };
    const updated = userRecord
      ? await GuideSession.findOneAndUpdate(
        { ...joinFilter, participants: { $elemMatch: { userId, status: 'left' } } },
        { $set: { 'participants.$.status': 'joined', 'participants.$.joinedAt': now, 'participants.$.lastSeenAt': now } },
        { returnDocument: 'after', runValidators: true },
      ).lean()
      : await GuideSession.findOneAndUpdate(
        { ...joinFilter, participants: { $not: { $elemMatch: { userId } } } },
        { $push: { participants: { userId, joinedAt: now, lastSeenAt: now, status: 'joined' } } },
        { returnDocument: 'after', runValidators: true },
      ).lean();

    if (updated) return { data: await presentParticipantSession(updated, models, userId) };

    const latest = await GuideSession.findOne(latestQuery).lean();
    if (!latest) return { error: 'GUIDE_SESSION_NOT_FOUND' };
    if (!JOINABLE_STATUSES.includes(latest.status)) return { error: 'GUIDE_SESSION_NOT_JOINABLE' };
    if (alreadyJoined(latest, userId)) return { data: await presentParticipantSession(latest, models, userId) };
    if (activeParticipants(latest.participants).length >= latest.maxParticipants) return { error: 'GUIDE_SESSION_FULL' };
    return { error: 'GUIDE_SESSION_JOIN_FAILED' };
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

    async previewByJoinCode(joinCode, userId) {
      const code = normalizeJoinCode(joinCode);
      if (!code) return { error: 'INVALID_JOIN_CODE' };
      const session = await GuideSession.findOne({ joinCode: code }).lean();
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      if (!JOINABLE_STATUSES.includes(session.status)) return { error: 'GUIDE_SESSION_NOT_JOINABLE' };
      return { data: await presentParticipantSession(session, models, userId) };
    },

    async listParticipantSessions(userId, filters = {}) {
      const query = { participants: { $elemMatch: { userId, status: 'joined' } } };
      if (filters.status !== undefined) {
        if (!SESSION_STATUSES.includes(filters.status)) return { error: 'INVALID_QUERY', details: [error('status', 'Invalid status filter')] };
        query.status = filters.status;
      }
      const sessions = await GuideSession.find(query).sort({ scheduledAt: 1, createdAt: -1, _id: -1 }).lean();
      const sorted = sessions.sort(sortParticipantSessions);
      return {
        data: await Promise.all(sorted.map(session => presentParticipantSession(session, models, userId))),
        meta: { count: sorted.length },
      };
    },

    async findParticipantSessionById(sessionId, userId) {
      const session = await GuideSession.findOne({
        _id: sessionId,
        participants: { $elemMatch: { userId, status: 'joined' } },
      }).lean();
      return session ? { data: await presentParticipantSession(session, models, userId) } : { error: 'GUIDE_SESSION_NOT_FOUND' };
    },

    async listPublic(filters = {}) {
      const query = { visibility: 'public', status: { $in: JOINABLE_STATUSES } };
      if (filters.status !== undefined) {
        if (!JOINABLE_STATUSES.includes(filters.status)) return { error: 'INVALID_QUERY', details: [error('status', 'Invalid status filter')] };
        query.status = filters.status;
      }
      if (filters.language !== undefined) {
        if (!['ar', 'en'].includes(filters.language)) return { error: 'INVALID_QUERY', details: [error('language', 'Invalid language filter')] };
        query['routeSnapshot.languages'] = filters.language;
      }
      const sessions = (await GuideSession.find(query).lean()).sort(sortPublicSessions);
      return {
        data: await Promise.all(sessions.map(session => presentPublicSession(session, models))),
        meta: { count: sessions.length },
      };
    },

    async findPublicById(sessionId) {
      const session = await GuideSession.findOne({ _id: sessionId, visibility: 'public', status: { $in: JOINABLE_STATUSES } }).lean();
      return session ? { data: await presentPublicSession(session, models) } : { error: 'GUIDE_SESSION_NOT_FOUND' };
    },

    async joinByCode(joinCode, userId) {
      const code = normalizeJoinCode(joinCode);
      if (!code) return { error: 'INVALID_JOIN_CODE' };
      const session = await GuideSession.findOne({ joinCode: code }).lean();
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      return joinSession({ session, userId, baseFilter: { joinCode: code }, latestQuery: { joinCode: code } });
    },

    async joinPublic(sessionId, userId) {
      if (!validObjectId(sessionId)) return { error: 'INVALID_INPUT', details: [error('id', 'A valid guide session id is required')] };
      const session = await GuideSession.findOne({ _id: sessionId, visibility: 'public' }).lean();
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      return joinSession({
        session,
        userId,
        baseFilter: { _id: session._id, visibility: 'public' },
        latestQuery: { _id: session._id, visibility: 'public' },
      });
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
          { returnDocument: 'after', runValidators: true },
        ).lean();
        return updated ? { data: presentGuideSession(updated) } : { error: 'GUIDE_SESSION_CANNOT_START' };
      } catch (err) {
        if (isDuplicateKey(err)) return { error: 'GUIDE_ALREADY_HAS_LIVE_SESSION' };
        throw err;
      }
    },

    async nextStop(sessionId, guideId) {
      const session = await GuideSession.findOne({ _id: sessionId, guideId }).lean();
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      if (session.status !== 'live') return { error: 'GUIDE_SESSION_CANNOT_ADVANCE' };
      const finalIndex = (session.routeSnapshot?.stops || []).length - 1;
      const currentIndex = session.currentStopIndex;
      if (!Number.isInteger(currentIndex) || currentIndex < 0 || currentIndex > finalIndex) return { error: 'GUIDE_SESSION_CANNOT_ADVANCE' };
      if (currentIndex >= finalIndex) return { error: 'GUIDE_SESSION_AT_FINAL_STOP' };

      const updated = await GuideSession.findOneAndUpdate(
        { _id: sessionId, guideId, status: 'live', currentStopIndex: currentIndex },
        { $inc: { currentStopIndex: 1 } },
        { returnDocument: 'after', runValidators: true },
      ).lean();
      return updated ? { data: presentGuideSession(updated) } : { error: 'GUIDE_SESSION_CANNOT_ADVANCE' };
    },

    async end(sessionId, guideId) {
      const session = await GuideSession.findOne({ _id: sessionId, guideId }).lean();
      if (!session) return { error: 'GUIDE_SESSION_NOT_FOUND' };
      if (session.status !== 'live') return { error: 'GUIDE_SESSION_CANNOT_END' };
      const updated = await GuideSession.findOneAndUpdate(
        { _id: sessionId, guideId, status: 'live' },
        { $set: { status: 'ended', endedAt: new Date() } },
        { returnDocument: 'after', runValidators: true },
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
        { returnDocument: 'after', runValidators: true },
      ).lean();
      return updated ? { data: presentGuideSession(updated) } : { error: 'GUIDE_SESSION_CANNOT_CANCEL' };
    },
  });
}
