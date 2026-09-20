export class ApiError extends Error {
  constructor(message, { status = 0, data = null, code = 'NETWORK_ERROR' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.code = code;
  }
}

function logRequest(message, ...args) {
  if (import.meta.env?.DEV) console.debug(`[api] ${message}`, ...args);
}

const API_BASE_URL = String(import.meta.env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function redactApiLogUrl(value) {
  return String(value).replace(/(\/guide-sessions\/join-preview\/)[^/?#]+/g, '$1[code]');
}

export async function apiClient(path, { timeoutMs = 12000, signal, ...options } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const requestUrl = `${API_BASE_URL}/api${path}`;
  logRequest(`request ${options.method || 'GET'} ${redactApiLogUrl(requestUrl)}`);
  try {
    const response = await fetch(requestUrl, {
      ...options,
      headers: { Accept: 'application/json', ...options.headers },
      credentials: options.credentials || 'include',
      cache: 'no-store',
      signal: controller.signal,
    });
    logRequest(`response ${response.status} ${options.method || 'GET'} ${redactApiLogUrl(requestUrl)}`);
    if (response.status === 204) return null;
    let data;
    try { data = await response.json(); } catch (error) {
      if (controller.signal.aborted) throw error;
      throw new ApiError('تعذّر قراءة رد الخادم. تحقق من تشغيله ثم أعد المحاولة.', { status: response.status, code: 'INVALID_RESPONSE' });
    }
    if (!response.ok) {
      throw new ApiError('تعذّر إكمال الطلب. أعد المحاولة.', {
        status: response.status,
        data,
        code: data?.error?.code || 'HTTP_ERROR',
      });
    }
    return data;
  } catch (error) {
    logRequest(`error ${options.method || 'GET'} ${redactApiLogUrl(requestUrl)}`, error?.status || error?.code || error?.name || 'network');
    if (error instanceof ApiError) throw error;
    if (signal?.aborted && !timedOut) throw error;
    throw new ApiError(timedOut
      ? 'انتهت مهلة الاتصال بالخادم. تحقق من تشغيله ثم أعد المحاولة.'
      : 'تعذّر الوصول إلى الخادم. تحقق من تشغيله والاتصال ثم أعد المحاولة.',
    { code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR' });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export function isHealthResponse(data) {
  return data?.server === 'up' && (
    (data.status === 'ready' && data.database === 'up') ||
    (data.status === 'unavailable' && data.database === 'down')
  );
}
