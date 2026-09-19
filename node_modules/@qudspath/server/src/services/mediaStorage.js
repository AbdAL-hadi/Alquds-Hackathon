import { createHash } from 'node:crypto';

export class MediaStorageError extends Error {
  constructor(code, message = code) {
    super(message);
    this.name = 'MediaStorageError';
    this.code = code;
  }
}

function signature(parameters, secret) {
  const payload = Object.entries(parameters)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
  return createHash('sha1').update(`${payload}${secret}`).digest('hex');
}

function configured(options) {
  return options.mediaProvider === 'cloudinary'
    && Boolean(options.cloudinaryCloudName && options.cloudinaryApiKey && options.cloudinaryApiSecret);
}

function ensureResponse(response) {
  if (!response?.ok) throw new MediaStorageError('MEDIA_UPLOAD_FAILED');
  return response.json().catch(() => { throw new MediaStorageError('MEDIA_UPLOAD_FAILED'); });
}

async function fetchWithTimeout(fetchImpl, url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } catch {
    throw new MediaStorageError('MEDIA_STORAGE_UNAVAILABLE');
  } finally {
    clearTimeout(timer);
  }
}

export function createCloudinaryStorage(options = {}, { fetchImpl = globalThis.fetch } = {}) {
  const isConfigured = configured(options) && typeof fetchImpl === 'function';
  const baseUrl = isConfigured
    ? `https://api.cloudinary.com/v1_1/${encodeURIComponent(options.cloudinaryCloudName)}`
    : '';

  return Object.freeze({
    provider: 'cloudinary',
    isConfigured,

    async upload({ buffer, mimetype }) {
      if (!isConfigured) throw new MediaStorageError('MEDIA_STORAGE_NOT_CONFIGURED');
      const timestamp = Math.floor(Date.now() / 1000);
      const parameters = { folder: 'qudspath/feed', timestamp };
      const form = new FormData();
      form.set('file', new Blob([buffer], { type: mimetype }), 'feed-upload');
      form.set('api_key', options.cloudinaryApiKey);
      form.set('timestamp', String(timestamp));
      form.set('folder', parameters.folder);
      form.set('signature', signature(parameters, options.cloudinaryApiSecret));

      const response = await fetchWithTimeout(fetchImpl, `${baseUrl}/image/upload`, { method: 'POST', body: form });
      const payload = await ensureResponse(response);
      if (!payload?.secure_url || !payload.public_id) throw new MediaStorageError('MEDIA_UPLOAD_FAILED');
      return { imageUrl: payload.secure_url, storagePublicId: payload.public_id };
    },

    async delete(storagePublicId) {
      if (!isConfigured || !storagePublicId) return false;
      const timestamp = Math.floor(Date.now() / 1000);
      const parameters = { invalidate: true, public_id: storagePublicId, timestamp };
      const form = new URLSearchParams({
        api_key: options.cloudinaryApiKey,
        public_id: storagePublicId,
        timestamp: String(timestamp),
        invalidate: 'true',
        signature: signature(parameters, options.cloudinaryApiSecret),
      });
      try {
        await fetchWithTimeout(fetchImpl, `${baseUrl}/image/destroy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form,
        });
      } catch {
        // Deleting the feed record must not fail because remote cleanup is unavailable.
      }
      return true;
    },
  });
}
