export const PARTICIPANT_SESSION_POLL_MS = 4000;

export function shouldPollParticipantSession(session) {
  return session?.status === 'scheduled' || session?.status === 'live';
}

export function isParticipantAccessError(error) {
  return error?.status === 401 || error?.status === 403 || error?.status === 404;
}

function browserVisibilityState() {
  return typeof document === 'undefined' ? 'visible' : document.visibilityState;
}

function onBrowserVisibilityChange(handler) {
  if (typeof document === 'undefined') return () => {};
  document.addEventListener('visibilitychange', handler);
  return () => document.removeEventListener('visibilitychange', handler);
}

export function createParticipantSessionPoller({
  getSession,
  initialSession = null,
  intervalMs = PARTICIPANT_SESSION_POLL_MS,
  visibilityState = browserVisibilityState,
  onVisibilityChange = onBrowserVisibilityChange,
  setTimer = globalThis.setTimeout,
  clearTimer = globalThis.clearTimeout,
  createAbortController = () => new AbortController(),
  onRequestStart = () => {},
  onRequestEnd = () => {},
  onSession = () => {},
  onInitialError = () => {},
  onBackgroundError = () => {},
  onAccessError = () => {},
} = {}) {
  let session = initialSession;
  let hasLoaded = Boolean(initialSession);
  let inFlight = false;
  let request = null;
  let timer = null;
  let stopped = false;
  let autoStopped = false;
  let controller = null;

  const clear = () => {
    if (timer) clearTimer(timer);
    timer = null;
  };

  const canAutoPoll = () => !stopped && !autoStopped && shouldPollParticipantSession(session);

  const schedule = () => {
    clear();
    if (canAutoPoll() && visibilityState() !== 'hidden') timer = setTimer(tick, intervalMs);
  };

  const fetchSession = ({ background = false } = {}) => {
    if (stopped) return Promise.resolve(null);
    if (background && visibilityState() === 'hidden') return Promise.resolve(null);
    if (inFlight) return request;

    const initial = !hasLoaded && !session;
    inFlight = true;
    controller = createAbortController?.();
    onRequestStart({ background, initial });

    request = Promise.resolve()
      .then(() => getSession({ signal: controller?.signal }))
      .then(response => {
        const next = response?.data || response;
        if (stopped) return next;
        session = next;
        hasLoaded = true;
        autoStopped = false;
        onSession(next, { background });
        onBackgroundError(null);
        schedule();
        return next;
      })
      .catch(error => {
        if (stopped || error?.name === 'AbortError') return null;
        if (isParticipantAccessError(error)) {
          autoStopped = true;
          clear();
          onAccessError(error);
          return null;
        }
        if (hasLoaded || session || background) {
          onBackgroundError(error);
          schedule();
        } else {
          onInitialError(error);
        }
        return null;
      })
      .finally(() => {
        inFlight = false;
        request = null;
        controller = null;
        onRequestEnd({ background, initial });
      });

    return request;
  };

  function tick() {
    timer = null;
    void fetchSession({ background: true });
  }

  const removeVisibilityListener = onVisibilityChange(() => {
    if (visibilityState() === 'hidden') {
      clear();
      return;
    }
    if (canAutoPoll()) void fetchSession({ background: true });
  });

  return {
    start(nextInitialSession = initialSession) {
      if (nextInitialSession) {
        session = nextInitialSession;
        hasLoaded = true;
      }
      return fetchSession({ background: false });
    },
    refresh() {
      autoStopped = false;
      return fetchSession({ background: false });
    },
    stop() {
      stopped = true;
      clear();
      controller?.abort?.();
      removeVisibilityListener?.();
    },
  };
}
