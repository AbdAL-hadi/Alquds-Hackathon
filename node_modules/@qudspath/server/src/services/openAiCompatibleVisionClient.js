export class VisionProviderError extends Error {
  constructor(code, message, { status = 503 } = {}) {
    super(message);
    this.name = 'VisionProviderError';
    this.code = code;
    this.status = status;
  }
}

export function parseVisionJsonObject(value) {
  if (value && typeof value === 'object') return value;
  const text = String(value || '').trim();
  const first = text.indexOf('{');
  const last = text.lastIndexOf('}');
  if (first < 0 || last <= first) {
    throw new VisionProviderError('VISION_INVALID_RESPONSE', 'Vision provider returned an invalid response', { status: 502 });
  }
  try {
    return JSON.parse(text.slice(first, last + 1));
  } catch {
    throw new VisionProviderError('VISION_INVALID_RESPONSE', 'Vision provider returned an invalid response', { status: 502 });
  }
}

function dataUrl(imageBuffer, mimeType) {
  return 'data:' + mimeType + ';base64,' + Buffer.from(imageBuffer).toString('base64');
}

export async function requestOpenAiCompatibleVisionJson(config, {
  imageBuffer,
  mimeType,
  systemPrompt,
  userPrompt,
  signal,
  fetchImpl = globalThis.fetch,
}) {
  const endpoint = String(config.heritageVisionEndpoint || '').trim();
  const apiKey = String(config.heritageVisionApiKey || '').trim();
  if (!endpoint || !apiKey) {
    throw new VisionProviderError('VISION_NOT_CONFIGURED', 'Vision provider is not configured', { status: 503 });
  }

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey,
      },
      body: JSON.stringify({
        model: config.heritageVisionModel || 'gpt-4o-mini',
        temperature: 0.1,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: userPrompt },
              { type: 'image_url', image_url: { url: dataUrl(imageBuffer, mimeType) } },
            ],
          },
        ],
      }),
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new VisionProviderError('VISION_PROVIDER_UNAVAILABLE', 'Vision provider is temporarily unavailable', { status: 502 });
  }

  if (!response.ok) {
    throw new VisionProviderError('VISION_PROVIDER_UNAVAILABLE', 'Vision provider is temporarily unavailable', {
      status: response.status === 429 ? 503 : 502,
    });
  }
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new VisionProviderError('VISION_INVALID_RESPONSE', 'Vision provider returned an invalid response', { status: 502 });
  }
  return parseVisionJsonObject(payload?.choices?.[0]?.message?.content);
}
