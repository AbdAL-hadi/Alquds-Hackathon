import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createFairPriceService, loadFairPriceDataset, normalizeRecognition } from '../src/services/fairPriceService.js';
import { createProductVisionService, ProductVisionError } from '../src/services/productVisionService.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

function twixRecognition(overrides = {}) {
  return {
    recognized: true,
    productName: 'Twix',
    brand: 'Twix',
    category: 'confectionery',
    subcategory: 'chocolate_bar',
    estimatedSize: { value: 50, unit: 'g' },
    confidence: 0.96,
    ...overrides,
  };
}

function appWith({ productVisionService, fairPriceService } = {}) {
  return createApp({
    isDatabaseReady: async () => true,
    productVisionService: productVisionService || { async identifyProduct() { return twixRecognition(); } },
    fairPriceService: fairPriceService || createFairPriceService(),
  });
}

function validUpload(agent) {
  return agent.post('/api/vision/fair-price')
    .attach('image', PNG, { filename: 'product.png', contentType: 'image/png' });
}

test('fair price dataset remains the local 50-product source of truth', () => {
  const service = createFairPriceService();
  assert.deepEqual(service.getDatasetInfo(), {
    currency: 'NIS',
    products: 50,
    categoryRanges: 10,
    sizeTolerancePercent: 0.2,
  });
  assert.equal(loadFairPriceDataset().products.find(product => product.id === 'twix-50g').fairPriceRangeNis.max, 4);
});

test('fair price matching returns exact, Arabic alias, and category estimates without AI prices', () => {
  const service = createFairPriceService();
  const exact = service.evaluate(twixRecognition());
  assert.deepEqual(exact.pricing, {
    min: 2.5,
    max: 4,
    currency: 'NIS',
    matchType: 'exact_product',
    confidence: 'high',
  });
  assert.equal(exact.matchedProduct.id, 'twix-50g');

  const arabicAlias = service.evaluate(twixRecognition({ productName: 'تويكس', brand: null }));
  assert.equal(arabicAlias.pricing.min, 2.5);
  assert.equal(arabicAlias.pricing.matchType, 'approximate_product');

  const fallback = service.evaluate({
    recognized: true,
    category: 'confectionery',
    subcategory: 'chocolate_bar',
    estimatedSize: { value: 45, unit: 'g' },
    confidence: 0.71,
  });
  assert.deepEqual(fallback.pricing, {
    min: 2,
    max: 5,
    currency: 'NIS',
    matchType: 'category_estimate',
    confidence: 'medium',
  });
  assert.equal(fallback.matchedProduct, null);
  assert.equal(fallback.message, 'Estimated from similar products.');
});

test('fair price matching normalizes litre sizes and leaves unrecognized images without a price', () => {
  const service = createFairPriceService();
  const water = service.evaluate({
    recognized: true,
    productName: 'Ain Asia Water',
    brand: 'Ain Asia',
    category: 'drink',
    subcategory: 'water',
    estimatedSize: { value: 1.5, unit: 'L' },
    confidence: 0.9,
  });
  assert.equal(water.matchedProduct.id, 'water-ain-asia-1_5l');

  const unknown = service.evaluate({ recognized: false, reason: 'Too blurry', confidence: 0.2 });
  assert.equal(unknown.pricing, null);
  assert.match(unknown.message, /could not be identified/i);
  assert.equal(normalizeRecognition({ recognized: true, category: 'other', confidence: 2 }).recognized, false);
});

test('product vision validates provider JSON and never accepts a provider price field', async () => {
  const service = createProductVisionService({
    heritageVisionProvider: 'openai-compatible',
    heritageVisionEndpoint: 'https://vision.example.test',
    heritageVisionApiKey: 'server-only',
    heritageVisionModel: 'test-model',
    heritageVisionTimeoutMs: 1000,
  }, {
    fetchImpl: async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ ...twixRecognition(), price: 999, currency: 'NIS' }) } }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }),
  });
  const recognition = await service.identifyProduct({ imageBuffer: PNG, mimeType: 'image/png' });
  assert.equal(recognition.productName, 'Twix');
  assert.equal(Object.hasOwn(recognition, 'price'), false);
  assert.equal(Object.hasOwn(recognition, 'currency'), false);

  const invalid = createProductVisionService({
    heritageVisionProvider: 'openai-compatible',
    heritageVisionEndpoint: 'https://vision.example.test',
    heritageVisionApiKey: 'server-only',
  }, {
    fetchImpl: async () => new Response(JSON.stringify({ choices: [{ message: { content: 'not json' } }] }), { status: 200 }),
  });
  await assert.rejects(
    invalid.identifyProduct({ imageBuffer: PNG, mimeType: 'image/png' }),
    error => error instanceof ProductVisionError && error.code === 'VISION_INVALID_RESPONSE',
  );
});

test('POST /api/vision/fair-price validates uploads and returns the canonical local price match', async () => {
  const response = await validUpload(request(appWith())).expect(200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.pricing.matchType, 'exact_product');
  assert.equal(response.body.pricing.max, 4);
  assert.equal(response.body.matchedProduct.id, 'twix-50g');
  assert.match(response.body.disclaimer, /estimated typical price range/i);

  const app = appWith();
  await request(app).post('/api/vision/fair-price').expect(400, { error: { code: 'IMAGE_REQUIRED', message: 'An image is required' } });
  await request(app).post('/api/vision/fair-price')
    .attach('image', Buffer.from('not-an-image'), { filename: 'bad.txt', contentType: 'text/plain' })
    .expect(400, { error: { code: 'INVALID_IMAGE_TYPE', message: 'Only JPEG, PNG, and WebP images are allowed' } });
});

test('POST /api/vision/fair-price keeps provider failures safe and can return no-price recognition', async () => {
  const failure = appWith({
    productVisionService: { async identifyProduct() { throw new Error('provider secret'); } },
  });
  await validUpload(request(failure)).expect(502, { error: { code: 'VISION_ANALYSIS_FAILED', message: 'Vision analysis failed' } });

  const noPrice = appWith({
    productVisionService: {
      async identifyProduct() {
        return { recognized: true, category: 'other', subcategory: 'unknown', confidence: 0.62 };
      },
    },
  });
  const response = await validUpload(request(noPrice)).expect(200);
  assert.equal(response.body.pricing, null);
  assert.match(response.body.message, /could not be identified/i);
});
