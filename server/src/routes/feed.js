import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { requireAuth } from '../middleware/auth.js';
import { MediaStorageError } from '../services/mediaStorage.js';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Map([
  ['image/jpeg', new Set(['.jpg', '.jpeg'])],
  ['image/png', new Set(['.png'])],
  ['image/webp', new Set(['.webp'])],
]);

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function validObjectId(value) {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function invalidUpload(code = 'INVALID_IMAGE_TYPE') {
  const uploadError = new Error(code);
  uploadError.code = code;
  return uploadError;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 4, parts: 5 },
  fileFilter: (_req, file, callback) => {
    const extensions = ALLOWED_TYPES.get(file.mimetype);
    const extension = path.extname(file.originalname || '').toLowerCase();
    if (!extensions || !extensions.has(extension)) return callback(invalidUpload());
    return callback(null, true);
  },
});

function uploadMiddleware(req, res, next) {
  upload.single('image')(req, res, uploadError => {
    if (!uploadError) return next();
    if (uploadError instanceof multer.MulterError && uploadError.code === 'LIMIT_FILE_SIZE') {
      return error(res, 413, 'FILE_TOO_LARGE', 'Image must be 5 MB or smaller');
    }
    if (uploadError.code === 'LIMIT_FILE_COUNT' || uploadError.code === 'LIMIT_PART_COUNT') {
      return error(res, 400, 'ONE_IMAGE_ONLY', 'Only one image is allowed per post');
    }
    if (uploadError.code === 'INVALID_IMAGE_TYPE') return error(res, 400, 'INVALID_IMAGE_TYPE', 'Only JPEG, PNG, and WebP images are allowed');
    return error(res, 400, 'INVALID_UPLOAD', 'The image upload could not be processed');
  });
}

function validImageSignature(file) {
  const bytes = file?.buffer;
  if (!bytes) return false;
  if (file.mimetype === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.mimetype === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return file.mimetype === 'image/webp'
    && bytes.length >= 12
    && bytes.subarray(0, 4).toString('ascii') === 'RIFF'
    && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
}

function optionalId(value) {
  if (value === undefined || value === null || value === '') return null;
  return validObjectId(value) ? value : undefined;
}

function captionValue(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return undefined;
  const caption = value.trim();
  return caption.length <= 500 ? caption || null : undefined;
}

function sendRepositoryError(res, result) {
  if (result?.error === 'JOURNEY_NOT_FOUND') return error(res, 404, 'JOURNEY_NOT_FOUND', 'Journey not found');
  if (result?.error === 'PLACE_NOT_FOUND') return error(res, 404, 'PLACE_NOT_FOUND', 'Place not found');
  if (result?.error === 'PLACE_NOT_IN_JOURNEY') return error(res, 400, 'PLACE_NOT_IN_JOURNEY', 'Place is not part of the selected journey');
  if (result?.error === 'FORBIDDEN') return error(res, 403, 'FEED_POST_FORBIDDEN', 'You cannot delete this post');
  if (result?.error === 'NOT_FOUND') return error(res, 404, 'FEED_POST_NOT_FOUND', 'Feed post not found');
  return null;
}

function sendStorageError(res, storageError) {
  if (!(storageError instanceof MediaStorageError)) return null;
  if (storageError.code === 'MEDIA_STORAGE_NOT_CONFIGURED') return error(res, 503, 'MEDIA_STORAGE_NOT_CONFIGURED', 'Photo storage is not configured');
  if (storageError.code === 'MEDIA_STORAGE_UNAVAILABLE') return error(res, 503, 'MEDIA_STORAGE_UNAVAILABLE', 'Photo storage is temporarily unavailable');
  return error(res, 502, 'MEDIA_UPLOAD_FAILED', 'The photo could not be uploaded');
}

function isAdminRequest(req, adminApiToken) {
  return Boolean(adminApiToken && req.get('X-Admin-Token') === adminApiToken);
}

async function requireDatabase(isDatabaseReady, res) {
  try {
    if (await isDatabaseReady()) return true;
  } catch {
    // handled below
  }
  error(res, 503, 'DATABASE_UNAVAILABLE', 'Database unavailable');
  return false;
}

export function createFeedRouter({ isDatabaseReady, feedRepository, mediaStorage, adminApiToken = '' }) {
  const router = express.Router();

  router.get('/', async (req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 10);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
      return error(res, 400, 'INVALID_FEED_PAGINATION', 'Invalid feed pagination');
    }
    try {
      return res.status(200).json(await feedRepository.listPublic({ page, limit, userId: req.auth?.userId || null }));
    } catch (requestError) {
      return next(requestError);
    }
  });

  router.get('/posts/:id', async (req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_FEED_POST_ID', 'Invalid feed post id');
    try {
      const result = await feedRepository.findById(req.params.id, req.auth?.userId || null);
      return result ? res.status(200).json(result) : error(res, 404, 'FEED_POST_NOT_FOUND', 'Feed post not found');
    } catch (requestError) {
      return next(requestError);
    }
  });

  router.post('/posts', requireAuth, uploadMiddleware, async (req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!req.file) return error(res, 400, 'IMAGE_REQUIRED', 'An image is required');
    if (!validImageSignature(req.file)) return error(res, 400, 'INVALID_IMAGE_TYPE', 'Only JPEG, PNG, and WebP images are allowed');
    const journeyId = optionalId(req.body?.journeyId);
    const placeId = optionalId(req.body?.placeId);
    const caption = captionValue(req.body?.caption);
    if (journeyId === undefined) return error(res, 400, 'INVALID_JOURNEY_ID', 'Invalid journey id');
    if (placeId === undefined) return error(res, 400, 'INVALID_PLACE_ID', 'Invalid place id');
    if (caption === undefined) return error(res, 400, 'INVALID_CAPTION', 'Caption must be 500 characters or fewer');

    try {
      const links = await feedRepository.validateLinks({ authorId: req.auth.userId, journeyId, placeId });
      const linkError = sendRepositoryError(res, links);
      if (linkError) return linkError;
      const uploaded = await mediaStorage?.upload(req.file);
      if (!uploaded?.imageUrl) throw new MediaStorageError('MEDIA_UPLOAD_FAILED');
      try {
        return res.status(201).json(await feedRepository.create({
          authorId: req.auth.userId,
          journeyId,
          placeId,
          imageUrl: uploaded.imageUrl,
          storagePublicId: uploaded.storagePublicId || null,
          caption,
        }));
      } catch (databaseError) {
        await mediaStorage?.delete(uploaded.storagePublicId);
        throw databaseError;
      }
    } catch (requestError) {
      const storageResponse = sendStorageError(res, requestError);
      if (storageResponse) return storageResponse;
      return next(requestError);
    }
  });

  router.delete('/posts/:id', async (req, res, next) => {
    if (!await requireDatabase(isDatabaseReady, res)) return;
    if (!validObjectId(req.params.id)) return error(res, 400, 'INVALID_FEED_POST_ID', 'Invalid feed post id');
    const admin = isAdminRequest(req, adminApiToken);
    if (!admin && !req.auth?.userId) return error(res, 401, 'AUTHENTICATION_REQUIRED', 'Authentication required');
    try {
      const result = await feedRepository.deleteById(req.params.id, { userId: req.auth?.userId || null, isAdmin: admin });
      const repositoryResponse = sendRepositoryError(res, result);
      if (repositoryResponse) return repositoryResponse;
      try {
        await mediaStorage?.delete(result.data.storagePublicId);
      } catch {
        // The database deletion is authoritative; remote media cleanup is best effort.
      }
      return res.status(200).json({ data: { id: result.data.id } });
    } catch (requestError) {
      return next(requestError);
    }
  });

  return router;
}
