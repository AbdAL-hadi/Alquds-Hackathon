import { requestOpenAiCompatibleVisionJson, VisionProviderError } from './openAiCompatibleVisionClient.js';
import { normalizeRecognition } from './fairPriceService.js';

const PRODUCT_PROMPT = [
  'You are a visual product identification component for a tourism fair-price system.',
  'Your only responsibility is to identify the visible product. Never estimate, suggest, infer, invent, or return any price.',
  'Analyze packaging, visible logo, brand text, product name, category, subcategory, approximate size, and visible characteristics.',
  'For traditional products, describe visible characteristics only. Never claim an item is handmade or authentic unless visually established with strong confidence.',
  'Return valid JSON only with keys: recognized boolean, productName string|null, brand string|null, category beverage|snack|confectionery|coffee|souvenir|other, subcategory string, estimatedSize { value: number|string|null, unit: ml|L|g|kg|pieces|null }, genericDescription string|null, productType branded|generic|traditional, handmadeLikelihood likely|unlikely|unknown|null, confidence number 0..1, reason string|null.',
  'If you cannot reliably identify a product category, set recognized to false, confidence low, and explain why. Never return a price or a currency.',
].join(' ');

export class ProductVisionError extends Error {
  constructor(code, message, { status = 503 } = {}) {
    super(message);
    this.name = 'ProductVisionError';
    this.code = code;
    this.status = status;
  }
}

function mockResult() {
  return normalizeRecognition({
    recognized: false,
    category: 'other',
    subcategory: 'unknown',
    confidence: 0,
    reason: 'Local development is using the mock Vision provider, which does not inspect product images.',
  });
}

export function createProductVisionService(config = {}, { fetchImpl = globalThis.fetch } = {}) {
  const provider = String(config.heritageVisionProvider || '').trim().toLowerCase();
  const timeoutMs = Number(config.heritageVisionTimeoutMs || 15000);
  return {
    async identifyProduct({ imageBuffer, mimeType }) {
      if (!imageBuffer?.length) throw new ProductVisionError('IMAGE_REQUIRED', 'An image is required', { status: 400 });
      if (provider === 'mock') return mockResult();
      if (provider !== 'openai-compatible') {
        throw new ProductVisionError('VISION_NOT_CONFIGURED', 'Vision provider is not configured', { status: 503 });
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const raw = await requestOpenAiCompatibleVisionJson(config, {
          imageBuffer,
          mimeType,
          systemPrompt: 'You identify visible consumer products conservatively. You never estimate prices.',
          userPrompt: PRODUCT_PROMPT,
          signal: controller.signal,
          fetchImpl,
        });
        return normalizeRecognition(raw);
      } catch (error) {
        if (error?.name === 'AbortError') throw new ProductVisionError('VISION_TIMEOUT', 'Vision analysis timed out', { status: 504 });
        if (error instanceof VisionProviderError) throw new ProductVisionError(error.code, error.message, { status: error.status });
        if (error instanceof ProductVisionError) throw error;
        throw new ProductVisionError('VISION_ANALYSIS_FAILED', 'Vision analysis failed', { status: 502 });
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
