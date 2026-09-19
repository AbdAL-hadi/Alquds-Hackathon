import { readFileSync } from 'node:fs';

export const SIZE_TOLERANCE_PERCENT = 0.2;

const DATASET_URL = new URL('../data/fairPrices.json', import.meta.url);
const TEXT_LIMIT = 160;
const CATEGORY_ALIASES = new Map([
  ['beverage', 'beverage'],
  ['drink', 'beverage'],
  ['drinks', 'beverage'],
  ['snack', 'snack'],
  ['snacks', 'snack'],
  ['confectionery', 'confectionery'],
  ['chocolate', 'confectionery'],
  ['coffee', 'coffee'],
  ['souvenir', 'souvenir'],
  ['souvenirs', 'souvenir'],
  ['gift', 'souvenir'],
  ['gifts', 'souvenir'],
  ['traditional', 'souvenir'],
  ['traditional_product', 'souvenir'],
  ['other', 'other'],
]);
const SUBCATEGORY_ALIASES = new Map([
  ['softdrink', 'soft_drink'],
  ['soft_drink', 'soft_drink'],
  ['energydrink', 'energy_drink'],
  ['energy_drink', 'energy_drink'],
  ['chocolatebar', 'chocolate_bar'],
  ['chocolate_bar', 'chocolate_bar'],
  ['kufiya', 'keffiyeh'],
  ['embroideredpurse', 'embroidered_purse'],
  ['embroidery_purse', 'embroidered_purse'],
]);

export class FairPriceDataError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FairPriceDataError';
  }
}

function cleanText(value, limit = TEXT_LIMIT) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limit);
}

function normalizeArabic(value) {
  return value
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');
}

export function normalizeKey(value) {
  return normalizeArabic(cleanText(value).normalize('NFKD'))
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCategory(value) {
  const key = normalizeKey(value).replace(/\s+/g, '_');
  return CATEGORY_ALIASES.get(key) || 'other';
}

function normalizeSubcategory(value) {
  const key = normalizeKey(value).replace(/\s+/g, '_');
  return SUBCATEGORY_ALIASES.get(key) || key || 'unknown';
}

function normalizeUnit(value) {
  const key = normalizeKey(value).replace(/\s+/g, '');
  if (['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres', 'مل'].includes(key)) return 'ml';
  if (['l', 'liter', 'liters', 'litre', 'litres', 'لتر'].includes(key)) return 'ml';
  if (['g', 'gram', 'grams', 'gm', 'غ', 'غم'].includes(key)) return 'g';
  if (['kg', 'kilogram', 'kilograms', 'كغ', 'كيلو'].includes(key)) return 'g';
  if (['piece', 'pieces', 'pc', 'pcs', 'قطعه', 'قطع'].includes(key)) return 'pieces';
  return '';
}

function normalizeSize(input) {
  const source = input && typeof input === 'object' ? input : { value: input };
  const originalUnit = normalizeKey(source?.unit).replace(/\s+/g, '');
  let value = Number(source?.value);
  let unit = normalizeUnit(source?.unit);
  if (!Number.isFinite(value) && typeof source?.value === 'string') {
    const match = source.value.match(/(\d+(?:[.,]\d+)?)/);
    if (match) value = Number(match[1].replace(',', '.'));
  }
  if (!Number.isFinite(value) || value <= 0 || !unit) {
    const label = cleanText(source?.value, 32);
    return { value: label || null, unit: null };
  }
  if (['l', 'liter', 'liters', 'litre', 'litres', 'لتر'].includes(originalUnit)) value *= 1000;
  if (['kg', 'kilogram', 'kilograms', 'كغ', 'كيلو'].includes(originalUnit)) value *= 1000;
  return { value: Math.round(value * 100) / 100, unit };
}

function isNumericSize(size) {
  return Number.isFinite(size?.value) && Boolean(size?.unit);
}

function sizesCompatible(a, b, tolerance) {
  if (!isNumericSize(a) || !isNumericSize(b) || a.unit !== b.unit) return false;
  return Math.abs(a.value - b.value) <= Math.max(a.value, b.value) * tolerance;
}

function productTerms(product) {
  return [
    product.nameEn,
    product.nameAr,
    product.brand,
    ...(Array.isArray(product.aliases) ? product.aliases : []),
    product.id,
  ].map(normalizeKey).filter(Boolean);
}

function inputMatchesTerms(input, terms) {
  const key = normalizeKey(input);
  if (!key) return false;
  return terms.some(term => term === key || (key.length >= 4 && (term.includes(key) || key.includes(term))));
}

function nameMatchScore(recognition, product) {
  const terms = productTerms(product);
  const productName = normalizeKey(recognition.productName);
  const brand = normalizeKey(recognition.brand);
  return {
    exactName: Boolean(productName && inputMatchesTerms(productName, terms)),
    exactBrand: Boolean(brand && normalizeKey(product.brand) === brand),
  };
}

function prepareDataset(dataset) {
  if (!dataset || !Array.isArray(dataset.products) || !Array.isArray(dataset.categoryRanges)) {
    throw new FairPriceDataError('Fair price dataset has an invalid shape');
  }
  const currency = cleanText(dataset.meta?.currency || 'NIS', 8) || 'NIS';
  const products = dataset.products
    .filter(product => product?.id && product?.fairPriceRangeNis)
    .map(product => ({
      ...product,
      category: normalizeCategory(product.category),
      subcategory: normalizeSubcategory(product.subcategory),
      normalizedSize: normalizeSize(product.size),
    }));
  const categoryRanges = dataset.categoryRanges
    .filter(range => range?.id && range?.fairPriceRangeNis)
    .map(range => ({
      ...range,
      category: normalizeCategory(range.category),
      subcategory: normalizeSubcategory(range.subcategory),
    }));
  if (!products.length || !categoryRanges.length) throw new FairPriceDataError('Fair price dataset is empty');
  return { currency, products, categoryRanges };
}

export function loadFairPriceDataset(fileUrl = DATASET_URL) {
  try {
    return JSON.parse(readFileSync(fileUrl, 'utf8'));
  } catch {
    throw new FairPriceDataError('Fair price dataset could not be loaded');
  }
}

export function normalizeRecognition(raw = {}) {
  const category = normalizeCategory(raw?.category);
  const subcategory = normalizeSubcategory(raw?.subcategory);
  const confidence = Math.max(0, Math.min(1, Number(raw?.confidence) || 0));
  const result = {
    recognized: Boolean(raw?.recognized === true && category !== 'other'),
    productName: cleanText(raw?.productName) || null,
    brand: cleanText(raw?.brand, 80) || null,
    category,
    subcategory,
    estimatedSize: normalizeSize(raw?.estimatedSize),
    genericDescription: cleanText(raw?.genericDescription) || null,
    productType: ['branded', 'generic', 'traditional'].includes(raw?.productType) ? raw.productType : 'generic',
    handmadeLikelihood: ['likely', 'unlikely', 'unknown'].includes(raw?.handmadeLikelihood) ? raw.handmadeLikelihood : null,
    confidence,
  };
  if (!result.recognized) {
    return {
      ...result,
      recognized: false,
      productName: null,
      brand: null,
      reason: cleanText(raw?.reason, 220) || 'The product could not be identified reliably.',
    };
  }
  return result;
}

function pricingFrom(range, matchType, confidence, currency) {
  const min = Number(range?.fairPriceRangeNis?.min);
  const max = Number(range?.fairPriceRangeNis?.max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || max < min) return null;
  return { min, max, currency, matchType, confidence };
}

function publicProduct(product) {
  return {
    id: product.id,
    nameEn: cleanText(product.nameEn),
    nameAr: cleanText(product.nameAr),
  };
}

function selectProductMatch(recognition, products, tolerance) {
  const candidates = products
    .map(product => {
      const { exactName, exactBrand } = nameMatchScore(recognition, product);
      const categoryMatches = recognition.category === product.category;
      const subcategoryMatches = recognition.subcategory !== 'unknown' && recognition.subcategory === product.subcategory;
      const sizeMatches = sizesCompatible(recognition.estimatedSize, product.normalizedSize, tolerance);
      const score = (exactName ? 80 : 0) + (exactBrand ? 35 : 0) + (categoryMatches ? 12 : 0) + (subcategoryMatches ? 18 : 0) + (sizeMatches ? 25 : 0);
      return { product, exactName, exactBrand, subcategoryMatches, sizeMatches, score };
    })
    .filter(candidate => candidate.score > 0)
    .sort((a, b) => b.score - a.score);

  const exact = candidates.find(candidate => candidate.exactName && candidate.exactBrand && candidate.sizeMatches);
  if (exact) return { ...exact, matchType: 'exact_product', confidence: 'high' };
  const aliasOrName = candidates.find(candidate => candidate.exactName && candidate.sizeMatches);
  if (aliasOrName) return { ...aliasOrName, matchType: 'approximate_product', confidence: 'medium' };
  const approximate = candidates.find(candidate => candidate.exactBrand && candidate.subcategoryMatches && candidate.sizeMatches);
  if (approximate) return { ...approximate, matchType: 'approximate_product', confidence: 'medium' };
  return null;
}

function sizeClassMatches(sizeClass, size, tolerance) {
  const key = normalizeKey(sizeClass).replace(/\s+/g, '_');
  if (!key) return false;
  if (!isNumericSize(size)) return ['small', 'medium', 'large', 'standard'].some(label => key.includes(label));
  const range = key.match(/(\d+(?:_\d+)?)\s*(ml|g)?_(\d+(?:_\d+)?)\s*(ml|g)?/);
  if (range) {
    const min = Number(range[1].replace('_', '.'));
    const max = Number(range[3].replace('_', '.'));
    const unit = normalizeUnit(range[2] || range[4]);
    return (!unit || unit === size.unit)
      && size.value >= min * (1 - tolerance)
      && size.value <= max * (1 + tolerance);
  }
  const about = key.match(/about_(\d+(?:_\d+)?)(ml|g)/);
  return Boolean(about && sizesCompatible(size, {
    value: Number(about[1].replace('_', '.')),
    unit: normalizeUnit(about[2]),
  }, tolerance));
}

function selectCategoryRange(recognition, ranges, tolerance) {
  const candidates = ranges
    .map(range => {
      const categoryMatches = range.category === recognition.category;
      const subcategoryMatches = range.subcategory === recognition.subcategory;
      const sizeMatches = sizeClassMatches(range.sizeClass, recognition.estimatedSize, tolerance);
      const score = (categoryMatches ? 20 : 0) + (subcategoryMatches ? 50 : 0) + (sizeMatches ? 20 : 0);
      return { range, categoryMatches, subcategoryMatches, sizeMatches, score };
    })
    .filter(candidate => candidate.categoryMatches)
    .sort((a, b) => b.score - a.score);
  return candidates.find(candidate => candidate.subcategoryMatches && (candidate.sizeMatches || !isNumericSize(recognition.estimatedSize)))
    || candidates.find(candidate => candidate.subcategoryMatches)
    || candidates.find(candidate => candidate.sizeMatches)
    || null;
}

export function createFairPriceService({ dataset = loadFairPriceDataset(), sizeTolerancePercent = SIZE_TOLERANCE_PERCENT } = {}) {
  const prepared = prepareDataset(dataset);
  const tolerance = Number.isFinite(sizeTolerancePercent) && sizeTolerancePercent > 0 && sizeTolerancePercent < 1
    ? sizeTolerancePercent
    : SIZE_TOLERANCE_PERCENT;

  return {
    evaluate(rawRecognition) {
      const recognition = normalizeRecognition(rawRecognition);
      if (!recognition.recognized) {
        return {
          recognition,
          pricing: null,
          matchedProduct: null,
          message: 'The product could not be identified reliably. Try a clearer photo of the package or label.',
        };
      }
      const productMatch = selectProductMatch(recognition, prepared.products, tolerance);
      if (productMatch) {
        const pricing = pricingFrom(productMatch.product, productMatch.matchType, productMatch.confidence, prepared.currency);
        if (pricing) return { recognition, pricing, matchedProduct: publicProduct(productMatch.product), message: null };
      }
      const rangeMatch = selectCategoryRange(recognition, prepared.categoryRanges, tolerance);
      if (rangeMatch) {
        const pricing = pricingFrom(rangeMatch.range, 'category_estimate', rangeMatch.range.confidence || 'medium', prepared.currency);
        if (pricing) {
          return {
            recognition,
            pricing,
            matchedProduct: null,
            message: 'Estimated from similar products.',
          };
        }
      }
      return {
        recognition,
        pricing: null,
        matchedProduct: null,
        message: 'We recognized the item, but we do not currently have enough price data to estimate a fair range.',
      };
    },
    getDatasetInfo() {
      return {
        currency: prepared.currency,
        products: prepared.products.length,
        categoryRanges: prepared.categoryRanges.length,
        sizeTolerancePercent: tolerance,
      };
    },
  };
}
