import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

function positiveInteger(value, fallback, name, max = 2147483647) {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
    throw new Error(`Invalid ${name}`);
  }
  return parsed;
}

export function readConfig(env = process.env) {
  const mongoUri = env.MONGODB_URI;
  if (!mongoUri || !/^mongodb(?:\+srv)?:\/\//.test(mongoUri)) {
    throw new Error('Set MONGODB_URI in server/.env (see server/.env.example)');
  }
  return Object.freeze({
    host: env.HOST || '127.0.0.1',
    port: positiveInteger(env.PORT, 3001, 'PORT', 65535),
    mongoUri,
    mongoTimeoutMs: positiveInteger(env.MONGODB_TIMEOUT_MS, 2000, 'MONGODB_TIMEOUT_MS', 10000),
    mongoRetryMs: positiveInteger(env.MONGODB_RETRY_MS, 3000, 'MONGODB_RETRY_MS', 60000),
    adminApiToken: env.ADMIN_API_TOKEN || '',
    clientOrigin: String(env.CORS_ORIGIN || env.CLIENT_ORIGIN || '').replace(/\/+$/, ''),
    secureCookies: env.AUTH_COOKIE_SECURE === 'true' || env.NODE_ENV === 'production',
    mediaProvider: env.MEDIA_PROVIDER || 'cloudinary',
    cloudinaryCloudName: env.CLOUDINARY_CLOUD_NAME || '',
    cloudinaryApiKey: env.CLOUDINARY_API_KEY || '',
    cloudinaryApiSecret: env.CLOUDINARY_API_SECRET || '',
    orsApiKey: env.ORS_API_KEY || '',
    orsBaseUrl: env.ORS_BASE_URL || 'https://api.openrouteservice.org',
    orsProfile: env.ORS_PROFILE || 'foot-walking',
    orsTimeoutMs: positiveInteger(env.ORS_TIMEOUT_MS, 10000, 'ORS_TIMEOUT_MS', 30000),
    aiProvider: env.AI_PROVIDER || 'rules',
    geminiApiKey: env.GEMINI_API_KEY || '',
    geminiModel: env.GEMINI_MODEL || 'gemini-2.0-flash',
    aiTimeoutMs: positiveInteger(env.AI_TIMEOUT_MS, 8000, 'AI_TIMEOUT_MS', 30000),
    aiMaxCandidates: positiveInteger(env.AI_MAX_CANDIDATES, 20, 'AI_MAX_CANDIDATES', 100),
    aiMaxOutputTokens: positiveInteger(env.AI_MAX_OUTPUT_TOKENS, 1000, 'AI_MAX_OUTPUT_TOKENS', 4096),
    heritageVisionProvider: env.HERITAGE_VISION_PROVIDER || '',
    heritageVisionEndpoint: env.HERITAGE_VISION_ENDPOINT || '',
    heritageVisionApiKey: env.HERITAGE_VISION_API_KEY || '',
    heritageVisionModel: env.HERITAGE_VISION_MODEL || 'gpt-4o-mini',
    heritageVisionTimeoutMs: positiveInteger(env.HERITAGE_VISION_TIMEOUT_MS, 15000, 'HERITAGE_VISION_TIMEOUT_MS', 60000),
  });
}

