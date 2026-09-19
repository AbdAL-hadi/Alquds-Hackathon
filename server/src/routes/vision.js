import express from 'express';
import { createVisionImageUploadMiddleware, hasValidVisionImageSignature } from '../middleware/visionUpload.js';
import { ProductVisionError } from '../services/productVisionService.js';

const DEFAULT_RATE_MAX = 10;
const RATE_WINDOW_MS = 60_000;
const DISCLAIMER = 'This is an estimated typical price range. Actual prices may vary by shop, area, size, and product quality.';

function error(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}

function rateLimiter(max = DEFAULT_RATE_MAX) {
  const buckets = new Map();
  return (req, res, next) => {
    const key = req.auth?.userId || req.ip || 'anonymous';
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || now - existing.startedAt > RATE_WINDOW_MS) {
      buckets.set(key, { startedAt: now, count: 1 });
      return next();
    }
    existing.count += 1;
    if (existing.count > max) return error(res, 429, 'VISION_RATE_LIMITED', 'Too many price checks. Try again shortly.');
    return next();
  };
}

function sendVisionError(res, requestError) {
  if (requestError instanceof ProductVisionError) {
    return error(res, requestError.status || 503, requestError.code || 'VISION_ANALYSIS_FAILED', requestError.message || 'Vision analysis failed');
  }
  return error(res, 502, 'VISION_ANALYSIS_FAILED', 'Vision analysis failed');
}

export function createVisionRouter({ productVisionService = null, fairPriceService = null, rateLimitMax = DEFAULT_RATE_MAX } = {}) {
  const router = express.Router();
  const uploadImage = createVisionImageUploadMiddleware({ fields: 1 });

  router.post('/fair-price', uploadImage, rateLimiter(rateLimitMax), async (req, res, next) => {
    if (!req.file) return error(res, 400, 'IMAGE_REQUIRED', 'An image is required');
    if (!hasValidVisionImageSignature(req.file)) {
      return error(res, 400, 'INVALID_IMAGE_TYPE', 'Only JPEG, PNG, and WebP images are allowed');
    }
    if (!productVisionService?.identifyProduct || !fairPriceService?.evaluate) {
      return error(res, 503, 'VISION_NOT_CONFIGURED', 'Vision provider is not configured');
    }
    try {
      const recognition = await productVisionService.identifyProduct({
        imageBuffer: req.file.buffer,
        mimeType: req.file.mimetype,
      });
      const result = fairPriceService.evaluate(recognition);
      return res.status(200).json({
        success: true,
        recognition: result.recognition,
        pricing: result.pricing,
        matchedProduct: result.matchedProduct,
        ...(result.message ? { message: result.message } : {}),
        disclaimer: DISCLAIMER,
      });
    } catch (requestError) {
      if (requestError?.name === 'FairPriceDataError') {
        return error(res, 503, 'PRICE_DATA_UNAVAILABLE', 'Fair price data is temporarily unavailable');
      }
      const handled = sendVisionError(res, requestError);
      if (handled) return handled;
      return next(requestError);
    }
  });

  return router;
}
