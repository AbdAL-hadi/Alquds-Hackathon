const STATUSES = new Set(['identified', 'uncertain', 'unsupported']);
const MATCH_TYPES = new Set(['exact', 'category', 'none']);
const CATEGORIES = new Set(['landmark', 'mosque', 'church', 'market', 'gate', 'street', 'craft', 'food', 'museum', 'neighborhood', 'artifact', 'inscription', 'other']);
const CONFIDENCE_LABELS = new Set(['high', 'possible', 'uncertain']);
const MAX_TEXT = 700;
const MAX_SHORT_TEXT = 180;
const MAX_LIST_ITEMS = 6;

const GATE_ALIASES = Object.freeze([
  { key: 'damascus-gate', terms: ['damascus gate', 'bab al-amud', 'bab al amud', 'باب العامود', 'باب العمود'] },
  { key: 'jaffa-gate', terms: ['jaffa gate', 'bab al-khalil', 'bab al khalil', 'باب الخليل'] },
  { key: 'lions-gate', terms: ['lions gate', "lion's gate", 'bab al-asbat', 'bab al asbat', 'باب الأسباط', 'باب الاسباط'] },
  { key: 'zion-gate', terms: ['zion gate', 'bab nabi daud', 'bab nabi dawud', 'باب النبي داود'] },
  { key: 'herods-gate', terms: ["herod's gate", 'herods gate', 'bab al-zahra', 'bab al zahra', 'باب الساهرة', 'باب الزاهرة'] },
  { key: 'new-gate', terms: ['new gate', 'bab al-jadid', 'bab al jadid', 'الباب الجديد', 'باب الجديد'] },
  { key: 'dung-gate', terms: ['dung gate', 'moroccan gate', 'bab al-maghariba', 'bab al maghariba', 'باب المغاربة'] },
]);

export class HeritageVisionError extends Error {
  constructor(code, message, { status = 503 } = {}) {
    super(message);
    this.name = 'HeritageVisionError';
    this.code = code;
    this.status = status;
  }
}

function stripMarkup(value) {
  return String(value || '').replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

function text(value, fallback = '', limit = MAX_TEXT) {
  const clean = stripMarkup(value || fallback);
  return clean.length > limit ? `${clean.slice(0, Math.max(0, limit - 1)).trim()}…` : clean;
}

function localized(value, fallbackEn, fallbackAr = '') {
  const source = value && typeof value === 'object' ? value : {};
  return {
    en: text(source.en, fallbackEn, MAX_TEXT),
    ar: text(source.ar, fallbackAr || fallbackEn, MAX_TEXT),
  };
}

function list(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_LIST_ITEMS).map(item => text(item, '', MAX_SHORT_TEXT)).filter(Boolean);
}

function numberBetweenZeroAndOne(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(0, Math.min(1, parsed));
}

function confidenceLabelFor(confidence) {
  if (confidence >= 0.78) return 'high';
  if (confidence >= 0.42) return 'possible';
  return 'uncertain';
}

function combinedLocalizedText(value) {
  if (!value || typeof value !== 'object') return stripMarkup(value);
  return `${stripMarkup(value.en)} ${stripMarkup(value.ar)}`.trim();
}

function gateKeyFromText(value) {
  const lowered = stripMarkup(value).toLowerCase();
  if (!lowered) return null;
  return GATE_ALIASES.find(gate => gate.terms.some(term => lowered.includes(term.toLowerCase())))?.key || null;
}

function currentStopGateKey(context = {}) {
  const stop = context.currentStop || {};
  return gateKeyFromText([
    combinedLocalizedText(stop.name),
    stop.slug,
    stop.category,
  ].filter(Boolean).join(' '));
}

function modelSubjectGateKey(raw = {}) {
  return gateKeyFromText([
    combinedLocalizedText(raw.subject),
    combinedLocalizedText(raw.explanation),
  ].filter(Boolean).join(' '));
}

function uncertaintyNote(reason) {
  if (reason === 'gate-conflict') {
    return 'AI vision confused this Old City gate with another gate; verify the exact name locally.';
  }
  return 'Old City gates can look similar from photos, so the exact gate name should be verified locally.';
}

export function normalizeHeritageVisionResult(raw = {}, context = {}) {
  const inputStatus = STATUSES.has(raw.status) ? raw.status : 'uncertain';
  const category = CATEGORIES.has(raw.category) ? raw.category : 'other';
  const stopGateKey = currentStopGateKey(context);
  const subjectGateKey = modelSubjectGateKey(raw);
  const gateConflict = Boolean(category === 'gate' && stopGateKey && subjectGateKey && stopGateKey !== subjectGateKey);
  const ambiguousGate = Boolean(category === 'gate' && !gateConflict);
  const rawConfidence = numberBetweenZeroAndOne(raw.confidence) ?? (inputStatus === 'identified' ? 0.66 : 0.28);
  const confidence = gateConflict ? Math.min(rawConfidence, 0.34) : ambiguousGate ? Math.min(rawConfidence, 0.76) : rawConfidence;
  const confidenceLabel = confidenceLabelFor(confidence);
  const status = gateConflict ? 'uncertain' : ambiguousGate && inputStatus === 'identified' && confidence < 0.78 ? 'uncertain' : inputStatus;
  const matchType = gateConflict ? 'category' : MATCH_TYPES.has(raw.matchType) ? raw.matchType : (status === 'identified' ? 'category' : 'none');
  const explanation = localized(raw.explanation, 'I can describe what appears in the image, but the identification is not verified.', 'أستطيع وصف ما يظهر في الصورة، لكن التعرف غير مؤكد.');
  const heritageRelevance = localized(raw.heritageRelevance, 'This may be connected to Jerusalem heritage. Please verify with local signage or a guide.', 'قد يكون هذا مرتبطاً بتراث القدس. تحقّق من اللوحات المحلية أو من مرشد.');
  const rawLimitations = list(raw.limitations);
  const limitations = [
    ...(gateConflict ? [uncertaintyNote('gate-conflict')] : ambiguousGate ? [uncertaintyNote('gate-ambiguous')] : []),
    ...(rawLimitations.length ? rawLimitations : ['AI vision can make mistakes; verify important details locally.']),
  ].slice(0, MAX_LIST_ITEMS);

  return {
    status,
    matchType,
    category,
    subject: gateConflict
      ? localized(null, 'Historic Old City gate - exact name uncertain', 'بوابة تاريخية في البلدة القديمة - الاسم غير مؤكد')
      : localized(raw.subject, status === 'identified' ? 'Possible heritage site' : 'Uncertain heritage view', status === 'identified' ? 'معلم تراثي محتمل' : 'مشهد تراثي غير مؤكد'),
    confidence,
    confidenceLabel,
    observations: list(raw.observations),
    explanation,
    heritageRelevance,
    visibleText: list(raw.visibleText),
    limitations,
    retakeHint: localized(raw.retakeHint, 'Try a clearer photo with the full landmark in frame.', 'جرّب صورة أوضح يظهر فيها المعلم كاملاً.'),
  };
}

function parseJsonObject(value) {
  if (value && typeof value === 'object') return value;
  const textValue = String(value || '').trim();
  const first = textValue.indexOf('{');
  const last = textValue.lastIndexOf('}');
  if (first < 0 || last <= first) throw new HeritageVisionError('VISION_INVALID_RESPONSE', 'Vision provider returned an invalid response', { status: 502 });
  return JSON.parse(textValue.slice(first, last + 1));
}

function dataUrl(buffer, mimeType) {
  return `data:${mimeType};base64,${Buffer.from(buffer).toString('base64')}`;
}

function contextSummary(context = {}) {
  const stopName = context.currentStop?.name?.en || context.currentStop?.name?.ar || context.currentStop?.slug || '';
  const interests = Array.isArray(context.journey?.interests) ? context.journey.interests.join(', ') : '';
  const coordinates = context.location?.latitude && context.location?.longitude ? `${context.location.latitude},${context.location.longitude}` : 'unknown';
  return { stopName, interests, coordinates, preferredLanguage: context.preferredLanguage || 'en' };
}

function mockResult(context = {}) {
  const summary = contextSummary(context);
  const name = summary.stopName || 'Jerusalem heritage detail';
  return normalizeHeritageVisionResult({
    status: 'uncertain',
    matchType: summary.stopName ? 'category' : 'none',
    category: 'landmark',
    subject: { en: name, ar: 'تفصيل تراثي في القدس' },
    confidence: 0.38,
    observations: ['Stone architecture or historic urban detail is visible.', 'The MVP mock provider does not perform real image recognition.'],
    explanation: {
      en: `This looks like a heritage-related view near ${name}. Treat this as guidance, not a verified identification.`,
      ar: 'تبدو الصورة مرتبطة بمشهد تراثي في القدس. اعتبر النتيجة إرشادية وليست تعريفاً مؤكداً.',
    },
    heritageRelevance: {
      en: 'Jerusalem heritage is often identified through stonework, gates, market streets, religious landmarks, inscriptions, and local craft details.',
      ar: 'يمكن تمييز تراث القدس من خلال الحجر، الأبواب، الأسواق، المعالم الدينية، النقوش، وتفاصيل الحرف المحلية.',
    },
    visibleText: [],
    limitations: ['Local development is using the mock provider.', 'No image is stored permanently by QudsPath.'],
    retakeHint: { en: 'For better recognition later, capture the full facade or sign in good light.', ar: 'لنتيجة أفضل لاحقاً، صوّر الواجهة أو اللوحة كاملة وبإضاءة جيدة.' },
  }, context);
}

async function callOpenAiCompatible(config, { imageBuffer, mimeType, context, signal, fetchImpl }) {
  const endpoint = String(config.heritageVisionEndpoint || '').trim();
  const apiKey = String(config.heritageVisionApiKey || '').trim();
  if (!endpoint || !apiKey) throw new HeritageVisionError('VISION_NOT_CONFIGURED', 'Vision provider is not configured', { status: 503 });
  const summary = contextSummary(context);
  const schemaInstruction = 'Return only JSON with keys: status identified|uncertain|unsupported, matchType exact|category|none, category landmark|mosque|church|market|gate|street|craft|food|museum|neighborhood|artifact|inscription|other, subject {en,ar}, confidence number 0..1, confidenceLabel high|possible|uncertain, observations string[], explanation {en,ar}, heritageRelevance {en,ar}, visibleText string[], limitations string[], retakeHint {en,ar}. Be conservative. Do not identify private people. Never use 1.0 confidence. For Jerusalem Old City gates, they are visually similar: unless the image shows distinctive signage or unmistakable architectural evidence, return status uncertain, matchType category, category gate, and subject like Historic Old City gate rather than a specific gate name. If the image appears to conflict with the current stop, explain the uncertainty instead of overriding the journey context.';
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: config.heritageVisionModel || 'gpt-4o-mini',
      temperature: 0.1,
      messages: [
        { role: 'system', content: 'You are a conservative Jerusalem heritage guide. Your first job is to avoid confident wrong identifications. Use uncertainty when landmarks are visually similar, especially Old City gates.' },
        { role: 'user', content: [
          { type: 'text', text: `${schemaInstruction}\nContext: current stop=${summary.stopName || 'unknown'}, interests=${summary.interests || 'none'}, coordinates=${summary.coordinates}, preferred language=${summary.preferredLanguage}.` },
          { type: 'image_url', image_url: { url: dataUrl(imageBuffer, mimeType) } },
        ] },
      ],
    }),
    signal,
  });
  if (!response.ok) throw new HeritageVisionError('VISION_PROVIDER_UNAVAILABLE', 'Vision provider is temporarily unavailable', { status: response.status === 429 ? 503 : 502 });
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  return normalizeHeritageVisionResult(parseJsonObject(content), context);
}

export function createHeritageVisionService(config = {}, { fetchImpl = globalThis.fetch } = {}) {
  const provider = String(config.heritageVisionProvider || '').trim().toLowerCase();
  const timeoutMs = Number(config.heritageVisionTimeoutMs || 15000);
  return {
    async analyzeHeritageImage({ imageBuffer, mimeType, context = {} }) {
      if (!imageBuffer?.length) throw new HeritageVisionError('IMAGE_REQUIRED', 'An image is required', { status: 400 });
      if (provider === 'mock') return mockResult(context);
      if (provider !== 'openai-compatible') throw new HeritageVisionError('VISION_NOT_CONFIGURED', 'Vision provider is not configured', { status: 503 });
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await callOpenAiCompatible(config, { imageBuffer, mimeType, context, signal: controller.signal, fetchImpl });
      } catch (error) {
        if (error?.name === 'AbortError') throw new HeritageVisionError('VISION_TIMEOUT', 'Vision analysis timed out', { status: 504 });
        if (error instanceof HeritageVisionError) throw error;
        throw new HeritageVisionError('VISION_ANALYSIS_FAILED', 'Vision analysis failed', { status: 502 });
      } finally {
        clearTimeout(timer);
      }
    },
  };
}