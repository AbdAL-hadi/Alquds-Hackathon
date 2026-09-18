const FALLBACK_WARNING = 'AI unavailable - showing a reliable estimated route.';

function uniqueStrings(values) {
  return [...new Set((Array.isArray(values) ? values : [])
    .filter(value => typeof value === 'string' && value.trim())
    .map(value => value.trim()))];
}

function candidatePayload(candidates) {
  return candidates.map(place => ({
    id: String(place.id),
    name: place.name?.en || place.slug,
    category: place.category,
    interests: place.interests || [],
    visitMinutes: place.visitMinutes,
    costMinor: place.costMinor,
    accessibilityStatus: place.accessibilityStatus || 'unknown',
    openingHours: place.openingHours || null,
  }));
}

function parseGeminiPayload(payload) {
  const text = payload?.candidates?.[0]?.content?.parts
    ?.map(part => typeof part?.text === 'string' ? part.text : '')
    .join('')
    .trim();
  if (!text) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export function validateAiRecommendation(result, candidates = []) {
  if (!result || typeof result !== 'object' || !Array.isArray(result.placeIds)) {
    return { valid: false, placeIds: [], reason: '', warnings: ['AI returned an invalid recommendation.'] };
  }
  const candidateIds = new Set(candidates.map(candidate => String(candidate.id)));
  const requested = uniqueStrings(result.placeIds);
  if (!requested.length || requested.some(placeId => !candidateIds.has(placeId))) {
    return { valid: false, placeIds: [], reason: '', warnings: ['AI selected a place outside the validated candidate set.'] };
  }
  return {
    valid: true,
    placeIds: requested,
    reason: typeof result.reason === 'string' ? result.reason.trim().slice(0, 500) : '',
    warnings: uniqueStrings(result.warnings),
  };
}

export function createAiRecommendationService(config = {}, { fetchImpl = globalThis.fetch } = {}) {
  const provider = config.aiProvider || 'rules';
  const enabled = provider === 'gemini' && Boolean(config.geminiApiKey);
  const maxCandidates = Math.max(1, Number(config.aiMaxCandidates) || 20);
  const timeoutMs = Math.max(1, Number(config.aiTimeoutMs) || 8000);
  const maxOutputTokens = Math.max(1, Number(config.aiMaxOutputTokens) || 1000);
  const model = config.geminiModel || 'gemini-2.0-flash';

  return Object.freeze({
    async rankCandidates({ preferences, candidates = [] } = {}) {
      if (!candidates.length || provider !== 'gemini') return { source: 'rules', warnings: [] };
      if (!enabled || typeof fetchImpl !== 'function') return { source: 'rules', warnings: [FALLBACK_WARNING] };
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const prompt = [
          'Return strict JSON only: {"placeIds":["existing-mongodb-place-id"],"reason":"Short explanation","warnings":[]}.',
          'Select and rank only from the supplied candidates. Do not invent places, ids, coordinates, URLs, or sources.',
          `Preferences: ${JSON.stringify({ interests: preferences.interests, categories: preferences.categories, availableHours: preferences.availableHours, budgetMinor: preferences.budgetMinor, pace: preferences.pace, accessibilityRequirements: preferences.accessibilityRequirements, preferredLanguage: preferences.preferredLanguage })}.`,
          `Candidates: ${JSON.stringify(candidatePayload(candidates.slice(0, maxCandidates)))}`,
        ].join('\n');
        const response = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', maxOutputTokens },
          }),
          signal: controller.signal,
        });
        if (!response.ok) return { source: 'rules', warnings: [FALLBACK_WARNING] };
        const result = parseGeminiPayload(await response.json());
        if (!result) return { source: 'rules', warnings: [FALLBACK_WARNING] };
        return { source: 'ai', result, warnings: [] };
      } catch {
        return { source: 'rules', warnings: [FALLBACK_WARNING] };
      } finally {
        clearTimeout(timeout);
      }
    },
  });
}

export { FALLBACK_WARNING };
