export class ApiError extends Error {
  constructor(message, { status = 0, data = null, code = 'NETWORK_ERROR' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
    this.code = code;
  }
}

export async function apiClient(path, { timeoutMs = 12000, signal, ...options } = {}) {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  try {
    const response = await fetch(`/api${path}`, {
      ...options,
      headers: { Accept: 'application/json', ...options.headers },
      cache: 'no-store',
      signal: controller.signal,
    });
    let data;
    try { data = await response.json(); } catch (error) {
      if (controller.signal.aborted) throw error;
      throw new ApiError('تعذّر قراءة رد الخادم. تحقق من تشغيله ثم أعد المحاولة.', { status: response.status, code: 'INVALID_RESPONSE' });
    }
    if (!response.ok) {
      throw new ApiError('تعذّر إكمال الطلب. أعد المحاولة.', { status: response.status, data, code: 'HTTP_ERROR' });
    }
    return data;
  } catch (error) {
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
