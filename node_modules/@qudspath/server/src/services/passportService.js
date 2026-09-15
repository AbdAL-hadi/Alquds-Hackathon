const CHALLENGES = Object.freeze([
  { id: 'culture-3', title: 'Cultural Thread', description: 'Visit 3 cultural or heritage places.', target: 3 },
  { id: 'journey-1', title: 'One Jerusalem Day', description: 'Complete one full Jerusalem day journey.', target: 1 },
  { id: 'market-local', title: 'Market Supporter', description: 'Visit a market or local business stop.', target: 1 },
  { id: 'walking-focus', title: 'Walking Explorer', description: 'Complete a walking-focused journey.', target: 1 },
  { id: 'category-3', title: 'Many Faces of Jerusalem', description: 'Visit places from at least 3 categories.', target: 3 },
]);

function id(value) {
  return value == null ? null : String(value);
}

export function identityFrom(input = {}) {
  const userId = typeof input.userId === 'string' ? input.userId.trim() : '';
  const sessionId = typeof input.sessionId === 'string' ? input.sessionId.trim() : '';
  if (userId) return { userId, sessionId: null, identityKey: `user:${userId}` };
  if (sessionId) return { userId: null, sessionId, identityKey: `session:${sessionId}` };
  return null;
}

function stamp(type, key, title, description, { journeyId = null, placeId = null, challengeId = null } = {}) {
  return { key, type, title, description, journeyId, placeId, challengeId, earnedAt: new Date() };
}

async function ensurePassport(models, identity) {
  const { Passport } = models;
  const existing = await Passport.findOne({ identityKey: identity.identityKey });
  if (existing) return existing;
  return Passport.create({
    identityKey: identity.identityKey,
    userId: identity.userId,
    sessionId: identity.sessionId,
    localImpact: { message: 'Start visiting local stops to build your impact.' },
  });
}

function addStamp(passport, nextStamp) {
  if (passport.stamps.some(item => item.key === nextStamp.key)) return false;
  passport.stamps.push(nextStamp);
  return true;
}

async function loadPlaces(models, placeIds) {
  const { Place } = models;
  const places = await Place.find({ _id: { $in: placeIds } })
    .select('_id category interests localImpact localImpactCategory localTip name')
    .lean();
  return places;
}

function impactFromPlaces(places) {
  const localPlaces = places.filter(place => place.localImpact);
  const categories = [...new Set(localPlaces.map(place => place.localImpactCategory).filter(Boolean))].sort();
  const score = localPlaces.length * 10 + categories.length * 5;
  return {
    localStopsVisited: localPlaces.length,
    categoriesSupported: categories,
    score,
    message: localPlaces.length
      ? `You supported ${localPlaces.length} local-impact stop${localPlaces.length === 1 ? '' : 's'} across ${categories.length || 1} local theme${categories.length === 1 ? '' : 's'}.`
      : 'Visit local markets, culture, food, crafts, or heritage stops to build local impact.',
  };
}

function challengeProgress({ places, passport, completedJourneys }) {
  const cultural = places.filter(place => place.interests?.includes('culture') || ['culture', 'heritage'].includes(place.localImpactCategory)).length;
  const market = places.filter(place => place.category === 'market' || ['market', 'food', 'crafts'].includes(place.localImpactCategory)).length;
  const walkingJourney = completedJourneys.some(journey => journey.interests?.includes('walking'));
  const categories = new Set(places.map(place => place.category).filter(Boolean));
  return CHALLENGES.map(challenge => {
    const value = challenge.id === 'culture-3' ? cultural
      : challenge.id === 'journey-1' ? passport.completedJourneysCount
        : challenge.id === 'market-local' ? market
          : challenge.id === 'walking-focus' ? (walkingJourney ? 1 : 0)
            : categories.size;
    return {
      ...challenge,
      value: Math.min(value, challenge.target),
      completed: value >= challenge.target,
    };
  });
}

async function recalculatePassportDocument(models, passport) {
  const { Journey } = models;
  const places = await loadPlaces(models, passport.visitedPlaceIds);
  const completedJourneys = passport.completedJourneyIds?.length
    ? await Journey.find({ _id: { $in: passport.completedJourneyIds } }).select('interests').lean()
    : [];
  const challenges = challengeProgress({ places, passport, completedJourneys });
  const completedIds = challenges.filter(challenge => challenge.completed).map(challenge => challenge.id);
  passport.completedChallengeIds = completedIds;
  passport.localImpact = impactFromPlaces(places);
  for (const challenge of challenges.filter(item => item.completed)) {
    addStamp(passport, stamp(
      challenge.id === 'journey-1' ? 'journey_completed' : 'culture',
      `challenge:${challenge.id}`,
      challenge.title,
      challenge.description,
      { challengeId: challenge.id },
    ));
  }
  await passport.save();
  return presentPassport(passport.toObject(), challenges);
}

export function presentChallenges() {
  return CHALLENGES.map(challenge => ({ ...challenge }));
}

export async function getOrCreatePassport(models, identityInput) {
  const identity = identityFrom(identityInput);
  if (!identity) return { error: 'MISSING_IDENTITY' };
  const passport = await ensurePassport(models, identity);
  return recalculatePassportDocument(models, passport);
}

export async function recalculatePassport(models, identityInput) {
  return getOrCreatePassport(models, identityInput);
}

export async function awardPlaceVisit(models, journey, stopId) {
  const identity = identityFrom(journey);
  if (!identity) return { earned: [] };
  const passport = await ensurePassport(models, identity);
  const place = await models.Place.findById(stopId).select('_id slug name category interests localImpact localImpactCategory').lean();
  if (!place) return { earned: [] };
  const earned = [];
  const placeId = id(place._id);
  if (!passport.visitedPlaceIds.map(id).includes(placeId)) passport.visitedPlaceIds.push(place._id);
  const stamps = [
    stamp('place_visit', `place:${placeId}:visit`, place.name?.en || place.slug, 'Visited a journey stop.', { journeyId: journey._id, placeId }),
  ];
  if (place.category === 'market') stamps.push(stamp('market', `place:${placeId}:market`, 'Market Supporter', 'Visited a market stop.', { journeyId: journey._id, placeId }));
  if (place.interests?.includes('food')) stamps.push(stamp('food', `place:${placeId}:food`, 'Food Trail', 'Visited a food-linked stop.', { journeyId: journey._id, placeId }));
  if (place.interests?.includes('history')) stamps.push(stamp('history', `place:${placeId}:history`, 'History Keeper', 'Visited a history stop.', { journeyId: journey._id, placeId }));
  if (place.interests?.includes('culture') || place.localImpactCategory === 'culture' || place.localImpactCategory === 'heritage') stamps.push(stamp('culture', `place:${placeId}:culture`, 'Culture Thread', 'Visited a culture or heritage stop.', { journeyId: journey._id, placeId }));
  if (place.interests?.includes('walking')) stamps.push(stamp('walking', `place:${placeId}:walking`, 'Walking Explorer', 'Visited a walking-focused stop.', { journeyId: journey._id, placeId }));
  if (journey.accessibilityRequirements?.length) stamps.push(stamp('accessibility', `place:${placeId}:accessibility`, 'Accessible Path', 'Visited a stop while following accessibility preferences.', { journeyId: journey._id, placeId }));
  for (const nextStamp of stamps) if (addStamp(passport, nextStamp)) earned.push(nextStamp);
  const presented = await recalculatePassportDocument(models, passport);
  return { earned, passport: presented.data };
}

export async function awardJourneyCompleted(models, journey) {
  const identity = identityFrom(journey);
  if (!identity) return { earned: [] };
  const passport = await ensurePassport(models, identity);
  const journeyId = id(journey._id);
  const completedIds = passport.completedJourneyIds.map(id);
  if (!completedIds.includes(journeyId)) {
    passport.completedJourneyIds.push(journey._id);
    passport.completedJourneysCount += 1;
  }
  const earned = [];
  const completion = stamp('journey_completed', `journey:${journeyId}:completed`, 'Jerusalem Day Complete', 'Completed a saved Jerusalem journey.', { journeyId });
  if (addStamp(passport, completion)) earned.push(completion);
  const presented = await recalculatePassportDocument(models, passport);
  return { earned, passport: presented.data };
}

export function presentPassport(passport, challenges = []) {
  return {
    data: {
      id: id(passport._id),
      userId: passport.userId,
      sessionId: passport.sessionId,
      stamps: (passport.stamps || []).map(item => ({
        key: item.key,
        type: item.type,
        title: item.title,
        description: item.description,
        journeyId: id(item.journeyId),
        placeId: id(item.placeId),
        challengeId: item.challengeId,
        earnedAt: item.earnedAt,
      })),
      challenges,
      localImpact: passport.localImpact,
      visitedPlacesCount: passport.visitedPlaceIds?.length || 0,
      completedJourneysCount: passport.completedJourneysCount || 0,
      completedChallengeIds: passport.completedChallengeIds || [],
      recentAchievements: [...(passport.stamps || [])].sort((a, b) => new Date(b.earnedAt) - new Date(a.earnedAt)).slice(0, 5).map(item => ({
        key: item.key,
        type: item.type,
        title: item.title,
        earnedAt: item.earnedAt,
      })),
      createdAt: passport.createdAt,
      updatedAt: passport.updatedAt,
    },
  };
}
