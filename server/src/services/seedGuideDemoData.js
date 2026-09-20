import { createJoinCode } from '../repositories/guideSessionRepository.js';
import { hashPassword, normalizeEmail } from './authService.js';

export const DEMO_GUIDE_EMAIL = 'guide@qudspath.demo';
export const DEMO_GUIDE_PASSWORD = 'GuideDemo123!';
export const DEMO_USER_EMAIL = 'traveler@qudspath.demo';
export const DEMO_USER_PASSWORD = 'TravelerDemo123!';

const OLD_CITY_ROUTE = 'Old City Heritage Walk';
const HIDDEN_ROUTE = 'Hidden Jerusalem Walk';
const PREFERRED_PUBLIC_SLUGS = [
  'damascus-gate-bab-al-amud',
  'via-dolorosa-jerusalem',
  'souq-al-qattanin-cotton-merchants-market',
  'church-of-the-holy-sepulchre',
  'jaffa-gate',
];
const PREFERRED_PRIVATE_SLUGS = [
  'herods-gate-bab-az-zahra',
  'lions-gate-bab-al-asbat',
  'western-wall',
  'jerusalem-cardo',
];

function id(value) {
  return value == null ? null : String(value);
}

function productionGuard(env) {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed demo data when NODE_ENV=production');
}

function demoConfig(env) {
  return {
    guideEmail: normalizeEmail(env.DEMO_GUIDE_EMAIL || DEMO_GUIDE_EMAIL),
    guidePassword: env.DEMO_GUIDE_PASSWORD || DEMO_GUIDE_PASSWORD,
    userEmail: normalizeEmail(env.DEMO_USER_EMAIL || DEMO_USER_EMAIL),
    userPassword: env.DEMO_USER_PASSWORD || DEMO_USER_PASSWORD,
    scheduledAt: new Date(Date.now() + Number(env.DEMO_SESSION_OFFSET_MINUTES || 30) * 60_000),
  };
}

async function upsertUser(User, { email, password, displayName, role, guideProfile }) {
  const normalizedEmail = normalizeEmail(email);
  const $set = {
    name: displayName,
    displayName,
    email: normalizedEmail,
    normalizedEmail,
    passwordHash: await hashPassword(password),
    preferredLanguage: 'ar',
    role,
    ...(guideProfile ? { guideProfile } : {}),
  };
  return User.findOneAndUpdate(
    { normalizedEmail },
    {
      $set,
      ...(guideProfile ? {} : { $unset: { guideProfile: '' } }),
    },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
}

async function placesBySlug(Place, slugs) {
  const places = await Place.find({ slug: { $in: slugs }, published: true, archived: { $ne: true } }).lean();
  const bySlug = new Map(places.map(place => [place.slug, place]));
  return slugs.map(slug => bySlug.get(slug)).filter(Boolean);
}

async function selectPlaces(Place) {
  const publicPlaces = await placesBySlug(Place, PREFERRED_PUBLIC_SLUGS);
  const privatePlaces = await placesBySlug(Place, PREFERRED_PRIVATE_SLUGS);
  if (publicPlaces.length >= 5 && privatePlaces.length >= 4) return { publicPlaces, privatePlaces };

  const fallback = await Place.find({
    published: true,
    archived: { $ne: true },
    'location.type': 'Point',
    'location.coordinates.1': { $gte: 31.7, $lte: 31.85 },
    'location.coordinates.0': { $gte: 35.18, $lte: 35.27 },
  }).sort({ routeOrder: 1, slug: 1 }).limit(9).lean();
  if (fallback.length < 9) {
    throw new Error('Demo seed needs at least 9 published Jerusalem places. Run npm run db:seed first.');
  }
  return { publicPlaces: fallback.slice(0, 5), privatePlaces: fallback.slice(5, 9) };
}

function distanceMeters(a, b) {
  const [lon1, lat1] = a.map(value => value * Math.PI / 180);
  const [lon2, lat2] = b.map(value => value * Math.PI / 180);
  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function routeMetrics(places) {
  const coordinates = places.map(place => place.location.coordinates);
  const distance = coordinates.slice(1).reduce((sum, point, index) => sum + distanceMeters(coordinates[index], point), 0);
  return {
    geometry: { type: 'LineString', coordinates },
    distanceMeters: Math.round(distance),
    durationSeconds: Math.round(distance / 1.2),
    routeSource: 'demo-seed-place-line',
    routeUpdatedAt: new Date(),
  };
}

function routeDocument(guideId, { title, description, visibility, places }) {
  const metrics = routeMetrics(places);
  return {
    guideId,
    title,
    description,
    languages: ['ar', 'en'],
    visibility,
    meetingPoint: { type: 'place', placeId: places[0]._id, name: null, location: null },
    stops: places.slice(1).map((place, index) => ({
      placeId: place._id,
      guideNotes: index === 0 ? 'Welcome the group and set the walking pace.' : `Pause for context at ${place.name?.en || place.slug}.`,
    })),
    ...metrics,
    status: 'published',
    publishedAt: new Date(),
  };
}

async function upsertRoute(GuideRoute, guideId, route) {
  return GuideRoute.findOneAndUpdate(
    { guideId, title: route.title },
    { $set: route },
    { returnDocument: 'after', upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
}

function sessionSnapshot(route) {
  return {
    title: route.title,
    description: route.description || null,
    languages: route.languages,
    stops: route.stops.map(stop => ({ placeId: stop.placeId, guideNotes: stop.guideNotes || null })),
    meetingPoint: route.meetingPoint,
    geometry: route.geometry,
    distanceMeters: route.distanceMeters,
    durationSeconds: route.durationSeconds,
    routeSource: route.routeSource,
    routeVisibility: route.visibility,
  };
}

async function createSession(GuideSession, route, visibility, scheduledAt) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      return await GuideSession.create({
        guideId: route.guideId,
        guideRouteId: route._id,
        routeSnapshot: sessionSnapshot(route),
        joinCode: createJoinCode(),
        visibility,
        status: 'scheduled',
        scheduledAt,
        maxParticipants: 20,
        participants: [],
        currentStopIndex: null,
        startedAt: null,
        endedAt: null,
        cancelledAt: null,
      });
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
  }
  throw new Error('Could not generate unique demo session join code');
}

export async function seedGuideDemoData(models, { env = process.env } = {}) {
  productionGuard(env);
  const { User, UserSession, Place, GuideRoute, GuideSession } = models;
  await Promise.all([User.init(), Place.init(), GuideRoute.init(), GuideSession.init()]);
  const config = demoConfig(env);
  const [guide, traveler] = await Promise.all([
    upsertUser(User, {
      email: config.guideEmail,
      password: config.guidePassword,
      displayName: 'Jerusalem Heritage Guide',
      role: 'tour_guide',
      guideProfile: {
        publicName: 'Jerusalem Heritage Guide',
        bio: 'A demo guide for warm, practical walks through Jerusalem heritage routes.',
        languages: ['Arabic', 'English'],
        yearsOfExperience: 7,
        certification: 'Demo guide profile for QudsPath presentations',
        verificationStatus: 'verified',
      },
    }),
    upsertUser(User, {
      email: config.userEmail,
      password: config.userPassword,
      displayName: 'Demo Traveler',
      role: 'user',
    }),
  ]);

  const { publicPlaces, privatePlaces } = await selectPlaces(Place);
  const [publicRoute, privateRoute] = await Promise.all([
    upsertRoute(GuideRoute, guide._id, routeDocument(guide._id, {
      title: OLD_CITY_ROUTE,
      description: 'A public demo walk connecting Old City gates, markets, and sacred heritage stops.',
      visibility: 'public',
      places: publicPlaces,
    })),
    upsertRoute(GuideRoute, guide._id, routeDocument(guide._id, {
      title: HIDDEN_ROUTE,
      description: 'A private invitation-only demo route for showing guided-session sharing.',
      visibility: 'private',
      places: privatePlaces,
    })),
  ]);

  await Promise.all([
    GuideSession.deleteMany({ guideId: guide._id }),
    UserSession.deleteMany({ userId: { $in: [guide._id, traveler._id] } }),
  ]);
  const [publicSession, privateSession] = await Promise.all([
    createSession(GuideSession, publicRoute, 'public', config.scheduledAt),
    createSession(GuideSession, privateRoute, 'private', config.scheduledAt),
  ]);

  return {
    guide: { id: id(guide._id), email: config.guideEmail, password: config.guidePassword },
    traveler: { id: id(traveler._id), email: config.userEmail, password: config.userPassword },
    routes: [
      { id: id(publicRoute._id), title: publicRoute.title, visibility: publicRoute.visibility, stopCount: publicRoute.stops.length },
      { id: id(privateRoute._id), title: privateRoute.title, visibility: privateRoute.visibility, stopCount: privateRoute.stops.length },
    ],
    sessions: [
      { id: id(publicSession._id), title: publicRoute.title, visibility: publicSession.visibility, status: publicSession.status, joinCode: publicSession.joinCode, scheduledAt: publicSession.scheduledAt },
      { id: id(privateSession._id), title: privateRoute.title, visibility: privateSession.visibility, status: privateSession.status, joinCode: privateSession.joinCode, scheduledAt: privateSession.scheduledAt },
    ],
    placeSlugs: [...publicPlaces, ...privatePlaces].map(place => place.slug),
    geometrySource: 'demo-seed-place-line',
  };
}
