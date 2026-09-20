import multer from 'multer';
import path from 'node:path';

export const VISION_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_TYPES = new Map([
  ['image/jpeg', new Set(['.jpg', '.jpeg'])],
  ['image/png', new Set(['.png'])],
  ['image/webp', new Set(['.webp'])],
]);

function invalidUpload(code = 'INVALID_IMAGE_TYPE') {
  const error = new Error(code);
  error.code = code;
  return error;
}

function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

export function createVisionImageUploadMiddleware({ fieldName = 'image', fields = 2 } = {}) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: VISION_MAX_IMAGE_BYTES, files: 1, fields, parts: fields + 2 },
    fileFilter: (_req, file, callback) => {
      const extensions = ALLOWED_TYPES.get(file.mimetype);
      const extension = path.extname(file.originalname || '').toLowerCase();
      if (!extensions || !extensions.has(extension)) return callback(invalidUpload());
      return callback(null, true);
    },
  });

  return (req, res, next) => {
    upload.single(fieldName)(req, res, uploadError => {
      if (!uploadError) return next();
      if (uploadError instanceof multer.MulterError && uploadError.code === 'LIMIT_FILE_SIZE') {
        return sendError(res, 413, 'FILE_TOO_LARGE', 'Image must be 5 MB or smaller');
      }
      if (uploadError.code === 'LIMIT_FILE_COUNT' || uploadError.code === 'LIMIT_PART_COUNT') {
        return sendError(res, 400, 'ONE_IMAGE_ONLY', 'Only one image is allowed');
      }
      if (uploadError.code === 'INVALID_IMAGE_TYPE') {
        return sendError(res, 400, 'INVALID_IMAGE_TYPE', 'Only JPEG, PNG, and WebP images are allowed');
      }
      return sendError(res, 400, 'INVALID_UPLOAD', 'The image upload could not be processed');
    });
  };
}

export function hasValidVisionImageSignature(file) {
  const bytes = file?.buffer;
  if (!bytes?.length) return false;
  if (file.mimetype === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (file.mimetype === 'image/png') return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return file.mimetype === 'image/webp'
    && bytes.length >= 12
    && bytes.subarray(0, 4).toString('ascii') === 'RIFF'
    && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
}
