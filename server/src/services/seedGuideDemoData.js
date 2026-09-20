import { hashPassword, normalizeEmail } from './authService.js';
import { createGuideRouteRepository } from '../repositories/guideRouteRepository.js';
import { createGuideSessionRepository } from '../repositories/guideSessionRepository.js';
import { GUIDE_DEMO_DEFAULTS, GUIDE_DEMO_ROUTES } from '../data/guideDemoData.js';

function pointPair(place) {
  return Array.isArray(place?.location?.coordinates) && place.location.coordinates.length === 2
    ? place.location.coordinates.map(Number)
    : null;
}

function distanceMeters(a, b) {
  const latitude = ((a[1] + b[1]) / 2) * Math.PI / 180;
  const dx = (b[0] - a[0]) * 111320 * Math.cos(latitude);
  const dy = (b[1] - a[1]) * 110540;
  return Math.sqrt((dx * dx) + (dy * dy));
}

function createDeterministicRouteService() {
  return {
    async getDirections({ start, end, waypoints = [] }) {
      const coordinates = [start, ...waypoints, end].map(pair => pair.map(Number));
      let distance = 0;
      for (let index = 1; index < coordinates.length; index += 1) {
        distance += distanceMeters(coordinates[index - 1], coordinates[index]);
      }
      return {
        geometry: { type: 'LineString', coordinates },
        distanceMeters: Math.round(distance),
        durationSeconds: Math.round(distance / 1.25),
        source: 'demo-deterministic-fallback',
      };
    },
  };
}

function demoConfig(env = process.env) {
  return {
    guideEmail: env.DEMO_GUIDE_EMAIL || GUIDE_DEMO_DEFAULTS.guideEmail,
    guidePassword: env.DEMO_GUIDE_PASSWORD || GUIDE_DEMO_DEFAULTS.guidePassword,
    guideDisplayName: env.DEMO_GUIDE_NAME || GUIDE_DEMO_DEFAULTS.guideDisplayName,
    travelerEmail: env.DEMO_USER_EMAIL || GUIDE_DEMO_DEFAULTS.travelerEmail,
    travelerPassword: env.DEMO_USER_PASSWORD || GUIDE_DEMO_DEFAULTS.travelerPassword,
    travelerDisplayName: env.DEMO_USER_NAME || GUIDE_DEMO_DEFAULTS.travelerDisplayName,
  };
}

async function upsertDemoUser(User, { email, password, displayName, role, guideProfile }) {
  const normalizedEmail = normalizeEmail(email);
  const update = {
    $set: {
      email: normalizedEmail,
      normalizedEmail,
      displayName,
      name: displayName,
      passwordHash: await hashPassword(password),
      preferredLanguage: 'en',
      role,
      ...(guideProfile ? { guideProfile } : {}),
    },
  };
  if (!guideProfile) update.$unset = { guideProfile: 1 };
  return User.findOneAndUpdate({ normalizedEmail }, update, {
    upsert: true,
    returnDocument: 'after',
    runValidators: true,
    setDefaultsOnInsert: true,
  }).lean();
}

function fail(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function routePlaces(Place, slugs) {
  const places = await Place.find({ slug: { $in: slugs } }).select('_id slug location').lean();
  const bySlug = new Map(places.map(place => [place.slug, place]));
  const missing = slugs.filter(slug => !bySlug.has(slug));
  if (missing.length) {
    throw fail(`Demo route places are missing: ${missing.join(', ')}. Run npm.cmd run db:seed first.`, 'DEMO_PLACES_MISSING');
  }
  return slugs.map(slug => bySlug.get(slug));
}

async function resetRoute({ GuideRoute, routeRepository, guideId, definition, places, routeService }) {
  // The meeting point is the first place; GuideSession intentionally keeps it
  // separate from route stops to avoid duplicate place references.
  const stops = places.slice(1).map((place, index) => ({
    placeId: String(place._id),
    guideNotes: definition.notes[index + 1] || null,
  }));
  const payload = {
    title: definition.title,
    description: definition.description,
    languages: ['ar', 'en'],
    visibility: definition.visibility,
    stops,
    meetingPoint: { type: 'place', placeId: String(places[0]._id) },
  };
  const existing = await GuideRoute.findOne({ guideId, title: definition.title }).lean();
  const result = existing
    ? await routeRepository.update(String(existing._id), String(guideId), payload)
    : await routeRepository.create(String(guideId), payload);
  if (result.error) throw fail(`Unable to prepare demo route ${definition.title}: ${result.error}`, 'DEMO_ROUTE_FAILED');
  const published = await routeRepository.publish(result.data.id, String(guideId), {
    role: 'tour_guide',
    guideProfile: { verificationStatus: 'verified' },
  }, routeService);
  if (published.error) throw fail(`Unable to publish demo route ${definition.title}: ${published.error}`, 'DEMO_ROUTE_FAILED');
  return published.data;
}

export async function seedGuideDemoData(models, env = process.env) {
  const { User, UserSession, GuideRoute, GuideSession, Place } = models;
  const config = demoConfig(env);
  const guide = await upsertDemoUser(User, {
    email: config.guideEmail,
    password: config.guidePassword,
    displayName: config.guideDisplayName,
    role: 'tour_guide',
    guideProfile: {
      publicName: 'Jerusalem Heritage Guide',
      bio: 'Verified demo guide profile for QudsPath product demonstrations.',
      languages: ['Arabic', 'English'],
      yearsOfExperience: 8,
      certification: 'Demo profile; not an official certification claim.',
      verificationStatus: 'verified',
    },
  });
  const traveler = await upsertDemoUser(User, {
    email: config.travelerEmail,
    password: config.travelerPassword,
    displayName: config.travelerDisplayName,
    role: 'user',
  });
  await UserSession.deleteMany({ userId: { $in: [guide._id, traveler._id] } });

  const routeRepository = createGuideRouteRepository(models);
  const sessionRepository = createGuideSessionRepository(models);
  const routeService = createDeterministicRouteService();
  const routes = [];
  const sessions = [];
  for (const definition of GUIDE_DEMO_ROUTES) {
    const places = await routePlaces(Place, definition.placeSlugs);
    const route = await resetRoute({ GuideRoute, routeRepository, guideId: guide._id, definition, places, routeService });
    await GuideSession.deleteMany({ guideId: guide._id, guideRouteId: route.id });
    const session = await sessionRepository.create(String(guide._id), {
      role: 'tour_guide',
      guideProfile: { verificationStatus: 'verified' },
    }, {
      guideRouteId: route.id,
      visibility: definition.visibility,
      scheduledAt: null,
      maxParticipants: definition.visibility === 'public' ? 20 : 10,
    });
    if (session.error) throw fail(`Unable to create demo session ${definition.title}: ${session.error}`, 'DEMO_SESSION_FAILED');
    routes.push(route);
    sessions.push(session.data);
  }

  return {
    credentials: {
      guide: { email: config.guideEmail, password: config.guidePassword },
      traveler: { email: config.travelerEmail, password: config.travelerPassword },
    },
    guide: { id: String(guide._id), role: guide.role, verificationStatus: guide.guideProfile?.verificationStatus },
    traveler: { id: String(traveler._id), role: traveler.role },
    routes: routes.map(route => ({ id: route.id, title: route.title, visibility: route.visibility, stops: route.stops.length + 1, routeSource: route.routeSource })),
    sessions: sessions.map(session => ({ id: session.id, joinCode: session.joinCode, visibility: session.visibility, status: session.status })),
  };
}
