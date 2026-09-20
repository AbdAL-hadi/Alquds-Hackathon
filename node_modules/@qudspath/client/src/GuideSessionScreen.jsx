import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import RouteMap from './components/RouteMap.jsx';
import {
  advanceGuideSessionToNextStop,
  createGuideSession,
  endGuideSession,
  getGuideSession,
  getParticipantGuideSession,
  getPublicGuideSession,
  joinGuideSession,
  joinPublicGuideSession,
  previewGuideSessionByCode,
  startGuideSession,
} from './guideSessionsApi.js';
import { buildGuideSessionJoinUrl, normalizeJoinCode } from './guideSessionShareLinks.js';
import { createParticipantSessionPoller, PARTICIPANT_SESSION_POLL_MS } from './participantSessionPolling.js';
import { localizedValue } from './services/text.js';

const VISIBILITY_LABELS = { public: 'Public', private: 'Private' };
const STATUS_LABELS = { scheduled: 'Scheduled', live: 'Live', ended: 'Ended', cancelled: 'Cancelled' };
const JOIN_ERROR_MESSAGES = {
  INVALID_JOIN_CODE: 'Enter the six-character session code shared by your guide.',
  GUIDE_SESSION_NOT_FOUND: "We couldn't find that session code.",
  GUIDE_SESSION_NOT_JOINABLE: 'This guided session is no longer available to join.',
  GUIDE_SESSION_FULL: 'This guided session is full.',
  GUIDE_CANNOT_JOIN_OWN_SESSION: 'Guides cannot join their own session.',
};
const PUBLIC_JOIN_ERROR_MESSAGES = {
  GUIDE_SESSION_NOT_FOUND: 'This guided journey is no longer available.',
  GUIDE_SESSION_NOT_JOINABLE: 'This guided journey is no longer available to join.',
  GUIDE_SESSION_FULL: 'This guided journey is full.',
  GUIDE_CANNOT_JOIN_OWN_SESSION: 'Guides cannot join their own session.',
};

function title(session) {
  return session?.routeSnapshot?.title || 'Guided session';
}

function routeTitle(route) {
  return route?.title || 'Untitled route';
}

function formatDateTime(value) {
  if (!value) return 'Start anytime';
  try {
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  } catch {
    return 'Start anytime';
  }
}

function formatDuration(seconds) {
  return Number.isFinite(seconds) && seconds > 0 ? `${Math.round(seconds / 60)} min` : 'Not set';
}

function durationBetween(start, end) {
  if (!start || !end) return null;
  const minutes = Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000));
  return Number.isFinite(minutes) ? `${minutes} min` : null;
}

function toIsoDate(value) {
  return value ? new Date(value).toISOString() : null;
}

function isFutureSession(session) {
  return session?.scheduledAt && new Date(session.scheduledAt).getTime() > Date.now() + 60_000;
}

function joinErrorMessage(error) {
  return JOIN_ERROR_MESSAGES[error?.code] || error?.message || 'Could not load this guided session. Please try again.';
}

function publicJoinErrorMessage(error) {
  return PUBLIC_JOIN_ERROR_MESSAGES[error?.code] || error?.message || 'Could not join this guided journey. Please try again.';
}

function participantTitle(session) {
  return session?.routeTitle || 'Guided journey';
}

function guideName(session) {
  return session?.guide?.publicName || 'QudsPath guide';
}

function formatDistance(meters) {
  if (!Number.isFinite(meters) || meters <= 0) return 'Distance set by guide';
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function languageText(languages = []) {
  return languages.length ? languages.map(value => ({ ar: 'Arabic', en: 'English' }[value] || value)).join(', ') : 'Set by guide';
}

function sessionTimeText(session) {
  if (session?.status === 'live') return 'Live now';
  if (session?.status === 'ended') return session?.endedAt ? formatDateTime(session.endedAt) : 'Completed';
  if (session?.status === 'cancelled') return session?.cancelledAt ? formatDateTime(session.cancelledAt) : 'Cancelled';
  return session?.scheduledAt ? formatDateTime(session.scheduledAt) : 'Start time set by guide';
}

function capacityText(session) {
  if (session?.isFull) return 'Session full';
  const remaining = Number.isFinite(session?.capacityRemaining) ? session.capacityRemaining : null;
  return remaining == null ? 'Space available' : `${remaining} ${remaining === 1 ? 'spot' : 'spots'} left`;
}

function placeTitle(place) {
  return localizedValue(place?.name, 'en') || localizedValue(place?.name, 'ar') || place?.slug || 'Meeting point';
}

function meetingPointText(meetingPoint) {
  if (!meetingPoint) return 'Meeting point shared by guide';
  if (meetingPoint.type === 'place') return placeTitle(meetingPoint.place) || 'Meeting point';
  return meetingPoint.name || 'Custom meeting point';
}

function previewStops(session) {
  return (session?.stops || []).map((stop, index) => ({
    ...(stop.place || {}),
    placeId: stop.placeId,
    stopNumber: index + 1,
  }));
}

function stopRows(session) {
  return (session?.stops || session?.routeSnapshot?.stops || []).map((stop, index) => ({
    ...((stop.place || stop) || {}),
    placeId: stop.placeId,
    stopNumber: index + 1,
  }));
}

function stopName(stop, fallback = 'Stop') {
  return placeTitle(stop?.place || stop) || `${fallback} ${stop?.stopNumber || ''}`.trim();
}

function boundedCurrentIndex(session, stops) {
  if (!stops.length) return null;
  const index = Number.isInteger(session?.currentStopIndex) ? session.currentStopIndex : 0;
  return Math.min(Math.max(index, 0), stops.length - 1);
}

function participantUpdateAnnouncement(previous, next) {
  if (!previous || !next || previous.id !== next.id) return '';
  if (previous.status !== next.status) {
    if (next.status === 'live') return 'Guided journey started';
    if (next.status === 'ended') return 'Guided journey ended';
    if (next.status === 'cancelled') return 'Guided journey cancelled';
  }
  if (previous.currentStopIndex !== next.currentStopIndex && next.status === 'live') {
    const stops = stopRows(next);
    const currentIndex = boundedCurrentIndex(next, stops);
    const currentStop = currentIndex == null ? null : stops[currentIndex];
    return currentStop ? `Current stop updated to ${stopName(currentStop, 'current stop')}` : 'Current stop updated';
  }
  return '';
}

export function GuideSessionJoin({ initialJoinCode = '', onBack, onDone, onOpenJourney, onJoinIntentResolved }) {
  const [code, setCode] = useState(() => normalizeJoinCode(initialJoinCode) || '');
  const [preview, setPreview] = useState(null);
  const [joined, setJoined] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const previewInFlightRef = useRef(false);
  const joinInFlightRef = useRef(false);
  const previewCodeRef = useRef('');
  const cleanCode = code.trim().toUpperCase();
  const visibleSession = joined || preview;

  const loadPreview = async (event, codeOverride = cleanCode) => {
    event?.preventDefault?.();
    const nextCode = normalizeJoinCode(codeOverride);
    if (!nextCode || previewInFlightRef.current) return;
    previewInFlightRef.current = true;
    previewCodeRef.current = nextCode;
    setStatus('loading');
    setError('');
    setPreview(null);
    setJoined(null);
    try {
      const response = await previewGuideSessionByCode(nextCode);
      if (previewCodeRef.current !== nextCode) return;
      setPreview(response.data);
      setStatus('preview');
    } catch (requestError) {
      if (previewCodeRef.current !== nextCode) return;
      setError(joinErrorMessage(requestError));
      setStatus('idle');
    } finally {
      previewInFlightRef.current = false;
    }
  };

  useEffect(() => {
    const nextCode = normalizeJoinCode(initialJoinCode);
    if (!nextCode) return;
    setCode(nextCode);
    void loadPreview(null, nextCode);
  }, [initialJoinCode]);

  const join = async () => {
    if (!cleanCode || joinInFlightRef.current) return;
    joinInFlightRef.current = true;
    setStatus('joining');
    setError('');
    try {
      const response = await joinGuideSession(cleanCode);
      onJoinIntentResolved?.();
      setJoined(response.data);
      setPreview(response.data);
      setStatus('joined');
    } catch (requestError) {
      setError(joinErrorMessage(requestError));
      setStatus('preview');
    } finally {
      joinInFlightRef.current = false;
    }
  };

  const updateCode = value => {
    const nextCode = value.toUpperCase();
    setCode(nextCode);
    setError('');
    setJoined(null);
    setPreview(null);
    if (status !== 'joining') setStatus('idle');
  };

  if (joined) {
    return (
      <section className="guide-session-join-screen" aria-labelledby="join-success-title">
        <BackButton onBack={onBack} />
        <div className="join-success-mark" aria-hidden="true">✓</div>
        <p className="stop-label">Joined</p>
        <h1 id="join-success-title">{participantTitle(joined)}</h1>
        <dl className="guide-session-summary" aria-label="Joined session summary">
          <Summary label="Guide" value={guideName(joined)} />
          <Summary label="Time" value={sessionTimeText(joined)} />
          <Summary label="Meeting point" value={meetingPointText(joined.meetingPoint)} />
          <Summary label="People" value={`${joined.participantCount}/${joined.maxParticipants}`} />
        </dl>
        <div className="guide-session-actions">
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => onOpenJourney ? onOpenJourney(joined) : onDone?.()}>Open Guided Journey</button>
          <button type="button" className="updated-secondary pressable" onClick={onBack}>Back Home</button>
        </div>
      </section>
    );
  }

  return (
    <section className="guide-session-join-screen" aria-labelledby="join-code-title">
      <BackButton onBack={onBack} />
      <p className="stop-label">Guided journey</p>
      <h1 id="join-code-title">Join a guided journey</h1>
      <p className="guide-session-lede">Enter the session code shared by your guide.</p>

      <form className="guide-session-form" onSubmit={loadPreview}>
        <label className="guide-field guide-field--join-code">
          <span>Session code</span>
          <input
            value={code}
            onChange={event => updateCode(event.target.value)}
            autoComplete="off"
            inputMode="text"
            maxLength="12"
            placeholder="ABC123"
            aria-invalid={Boolean(error)}
          />
          {error && <small role="alert">{error}</small>}
        </label>
        <button type="submit" className="builder-continue builder-continue--final pressable" disabled={status === 'loading' || !cleanCode}>
          {status === 'loading' ? 'Checking...' : 'Continue'}
        </button>
      </form>

      {visibleSession && (
        <section className="join-preview" aria-labelledby="join-preview-title">
          <div className="guide-session-title-row">
            <div>
              <p className="stop-label">{visibleSession.status === 'live' ? 'Live now' : 'Preview'}</p>
              <h2 id="join-preview-title">{participantTitle(visibleSession)}</h2>
            </div>
            <span className={`guide-status guide-status--${visibleSession.status}`}>{STATUS_LABELS[visibleSession.status] || visibleSession.status}</span>
          </div>
          {visibleSession.routeDescription && <p>{visibleSession.routeDescription}</p>}
          <section className="join-guide" aria-label="Guide">
            {visibleSession.guide?.profilePhotoUrl && <img src={visibleSession.guide.profilePhotoUrl} alt="" />}
            <div>
              <strong>{guideName(visibleSession)}</strong>
              {visibleSession.guide?.bio && <span>{visibleSession.guide.bio}</span>}
            </div>
          </section>
          <dl className="guide-session-summary" aria-label="Session preview summary">
            <Summary label="Time" value={sessionTimeText(visibleSession)} />
            <Summary label="Meeting point" value={meetingPointText(visibleSession.meetingPoint)} />
            <Summary label="Languages" value={(visibleSession.languages || []).join(', ') || 'Set by guide'} />
            <Summary label="Stops" value={visibleSession.stopCount || 0} />
            <Summary label="Duration" value={formatDuration(visibleSession.durationSeconds)} />
            <Summary label="Distance" value={formatDistance(visibleSession.distanceMeters)} />
            <Summary label="People" value={`${visibleSession.participantCount}/${visibleSession.maxParticipants}`} />
            <Summary label="Availability" value={visibleSession.isFull ? 'Session full' : `${visibleSession.capacityRemaining} spots left`} />
          </dl>
          {visibleSession.geometry && (
            <section className="guide-session-map-section" aria-label="Route overview">
              <RouteMap geometry={visibleSession.geometry} stops={previewStops(visibleSession)} routeSource={visibleSession.routeSource} className="guide-session-map" showMarkerDetails={false} />
            </section>
          )}
          <ol className="join-stop-list" aria-label="Stops">
            {(visibleSession.stops || []).map((stop, index) => (
              <li key={`${stop.placeId}-${index}`}>
                <strong>{String(index + 1).padStart(2, '0')}</strong>
                <span>{placeTitle(stop.place) || `Stop ${index + 1}`}</span>
              </li>
            ))}
          </ol>
          {visibleSession.alreadyJoined ? (
            <div className="guide-session-actions">
              <p className="join-note" role="status">You've already joined this guided session.</p>
              <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => onOpenJourney ? onOpenJourney(visibleSession) : onDone?.()}>Open Guided Journey</button>
            </div>
          ) : (
            <div className="guide-session-actions">
              {visibleSession.isFull && <p className="join-note" role="status">Session full</p>}
              <button type="button" className="builder-continue builder-continue--final pressable" disabled={status === 'joining' || visibleSession.isFull} onClick={() => void join()}>
                {status === 'joining' ? 'Joining...' : 'Join guided journey'}
              </button>
            </div>
          )}
        </section>
      )}
    </section>
  );
}

export function GuideSessionParticipant({ sessionId, initialSession = null, onBack }) {
  const [session, setSession] = useState(initialSession);
  const [status, setStatus] = useState(initialSession ? 'ready' : 'loading');
  const [error, setError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const sessionRef = useRef(initialSession);
  const pollerRef = useRef(null);
  const id = sessionId || initialSession?.id;

  const applySession = nextSession => {
    setAnnouncement(participantUpdateAnnouncement(sessionRef.current, nextSession));
    sessionRef.current = nextSession;
    setSession(nextSession);
    setStatus('ready');
    setError('');
  };

  useEffect(() => {
    if (!id) return undefined;
    const startingSession = initialSession?.id === id ? initialSession : null;
    sessionRef.current = startingSession;
    setSession(startingSession);
    setStatus(startingSession ? 'ready' : 'loading');
    setError('');
    setSyncError('');

    const poller = createParticipantSessionPoller({
      initialSession: startingSession,
      getSession: ({ signal }) => getParticipantGuideSession(id, { signal }),
      onRequestStart: ({ background }) => {
        if (background) setSyncing(true);
        else if (!sessionRef.current) setStatus('loading');
      },
      onRequestEnd: () => setSyncing(false),
      onSession: applySession,
      onInitialError: requestError => {
        setError(requestError.message || 'Could not load this guided journey.');
        setStatus('error');
      },
      onBackgroundError: requestError => {
        setSyncError(requestError ? 'Connection interrupted. Retrying soon.' : '');
      },
      onAccessError: requestError => {
        setError(requestError.message || 'Could not load this guided journey.');
        setSession(null);
        sessionRef.current = null;
        setStatus('error');
      },
    });
    pollerRef.current = poller;
    void poller.start(startingSession);
    return () => {
      poller.stop();
      if (pollerRef.current === poller) pollerRef.current = null;
    };
  }, [id]);

  const load = () => pollerRef.current?.refresh();

  if (status === 'loading') {
    return <section className="guided-journey-screen"><BackButton onBack={onBack} /><State title="Loading guided journey" body="Please wait while your guided journey loads." /></section>;
  }

  if (status === 'error' || !session) {
    return <section className="guided-journey-screen"><BackButton onBack={onBack} /><State title="Could not load guided journey" body={error || 'Check your connection and try again.'} action="Retry" onAction={load} /></section>;
  }

  return <ParticipantSessionView session={session} error={error} syncError={syncError} syncing={syncing} announcement={announcement} onBack={onBack} onRefresh={load} />;
}

export function MyGuidedSessions({ sessions = [], loading = false, error = '', onBack, onOpenSession, onRetry }) {
  const live = sessions.filter(session => session.status === 'live');
  const upcoming = sessions.filter(session => session.status === 'scheduled');
  const past = sessions.filter(session => session.status === 'ended' || session.status === 'cancelled');
  return (
    <section className="guided-journey-screen" aria-labelledby="my-guided-title">
      <BackButton onBack={onBack} />
      <p className="stop-label">QudsPath</p>
      <h1 id="my-guided-title">My Guided Journeys</h1>
      {loading && <State title="Loading guided journeys" body="Please wait while your joined sessions load." />}
      {error && <p className="guide-inline-error" role="alert">{error}</p>}
      {!loading && !sessions.length && <State title="No guided journeys" body="Join with a session code when a guide shares one with you." action="Back Home" onAction={onBack} />}
      {!!live.length && <GuidedSessionGroup title="Live" sessions={live} onOpenSession={onOpenSession} />}
      {!!upcoming.length && <GuidedSessionGroup title="Upcoming" sessions={upcoming} onOpenSession={onOpenSession} />}
      {!!past.length && <GuidedSessionGroup title="Past" sessions={past} onOpenSession={onOpenSession} />}
      <div className="guide-session-actions">
        <button type="button" className="updated-secondary pressable" onClick={onRetry}>Refresh</button>
      </div>
    </section>
  );
}

export function PublicGuidedSessions({ sessions = [], loading = false, error = '', onBack, onOpenSession, onRetry }) {
  const [filter, setFilter] = useState('all');
  const visible = sessions.filter(session => filter === 'all' || session.status === filter);
  const live = visible.filter(session => session.status === 'live');
  const upcoming = visible.filter(session => session.status === 'scheduled');

  return (
    <section className="guided-journey-screen" aria-labelledby="public-guided-title">
      <BackButton onBack={onBack} />
      <p className="stop-label">QudsPath</p>
      <h1 id="public-guided-title">Guided Journeys</h1>
      <p className="guide-session-lede">Live and upcoming public guided routes through Jerusalem.</p>
      <div className="guide-section-tabs public-session-tabs" role="tablist" aria-label="Guided journey filter">
        {[
          ['all', 'All'],
          ['live', 'Live'],
          ['scheduled', 'Upcoming'],
        ].map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={filter === value} onClick={() => setFilter(value)}>{label}</button>
        ))}
      </div>
      {loading && <State title="Loading guided journeys" body="Please wait while public sessions load." />}
      {error && <p className="guide-inline-error" role="alert">{error}</p>}
      {!loading && !error && !sessions.length && <State title="No public guided journeys are available right now." body="Private sessions are still available with a guide's session code." />}
      {!loading && !error && !!sessions.length && !visible.length && <State title="No guided journeys match this filter." body="Try another status." />}
      {!!live.length && <PublicSessionGroup title="Live Now" sessions={live} onOpenSession={onOpenSession} />}
      {!!upcoming.length && <PublicSessionGroup title="Upcoming" sessions={upcoming} onOpenSession={onOpenSession} />}
      <div className="guide-session-actions">
        <button type="button" className="updated-secondary pressable" onClick={onRetry}>Refresh</button>
      </div>
    </section>
  );
}

function PublicSessionGroup({ title, sessions, onOpenSession }) {
  return (
    <section className="guided-session-group" aria-labelledby={`public-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <h2 id={`public-${title.toLowerCase().replace(/\s+/g, '-')}`}>{title}</h2>
      <div className="guided-session-list">
        {sessions.map(session => <PublicSessionRow key={session.id} session={session} onOpenSession={onOpenSession} />)}
      </div>
    </section>
  );
}

function PublicSessionRow({ session, onOpenSession }) {
  return (
    <button type="button" className="guided-session-row public-session-row pressable" onClick={() => onOpenSession?.(session)}>
      <span className={`guide-status guide-status--${session.status}`}>{session.status === 'live' ? 'Live now' : 'Scheduled'}</span>
      <strong>{participantTitle(session)}</strong>
      <small>{guideName(session)} - {sessionTimeText(session)}</small>
      <small>{session.stopCount || 0} stops - {formatDuration(session.durationSeconds)} - {capacityText(session)}</small>
    </button>
  );
}

export function PublicGuideSessionDetail({ sessionId, initialSession = null, currentUser, onBack, onRequireAuth, onJoined }) {
  const [session, setSession] = useState(initialSession || null);
  const [status, setStatus] = useState(initialSession ? 'ready' : 'loading');
  const [error, setError] = useState('');
  const [joinStatus, setJoinStatus] = useState('idle');
  const [joinError, setJoinError] = useState('');
  const joinInFlightRef = useRef(false);
  const id = sessionId || initialSession?.id;

  const load = async () => {
    if (!id) return;
    setStatus('loading');
    setError('');
    try {
      const response = await getPublicGuideSession(id);
      setSession(response.data);
      setStatus('ready');
    } catch (requestError) {
      setError(requestError?.code === 'GUIDE_SESSION_NOT_FOUND' ? 'This guided journey is no longer available.' : requestError.message || 'Could not load this guided journey.');
      setStatus('error');
    }
  };

  useEffect(() => {
    if (!initialSession && id) void load();
  }, [id]);

  const join = async () => {
    if (!session?.id || joinInFlightRef.current) return;
    if (!currentUser) {
      onRequireAuth?.(session);
      return;
    }
    joinInFlightRef.current = true;
    setJoinStatus('joining');
    setJoinError('');
    try {
      const response = await joinPublicGuideSession(session.id);
      setJoinStatus('joined');
      onJoined?.(response.data);
    } catch (requestError) {
      setJoinError(publicJoinErrorMessage(requestError));
      setJoinStatus('idle');
      if (requestError?.code === 'GUIDE_SESSION_FULL' || requestError?.code === 'GUIDE_SESSION_NOT_JOINABLE' || requestError?.code === 'GUIDE_SESSION_NOT_FOUND') {
        void load();
      }
    } finally {
      joinInFlightRef.current = false;
    }
  };

  if (status === 'loading') {
    return <section className="guided-journey-screen"><BackButton onBack={onBack} /><State title="Loading guided journey" body="Please wait while this public guided journey loads." /></section>;
  }

  if (status === 'error' || !session) {
    return <section className="guided-journey-screen"><BackButton onBack={onBack} /><State title="This guided journey is no longer available." body={error || 'Try another public guided journey.'} action="Retry" onAction={load} /></section>;
  }

  const stops = previewStops(session);
  return (
    <section className="guided-journey-screen" aria-labelledby="public-session-title">
      <BackButton onBack={onBack} />
      <div className="guide-session-title-row">
        <div>
          <p className="stop-label">{session.status === 'live' ? 'Live now' : 'Public guided journey'}</p>
          <h1 id="public-session-title">{participantTitle(session)}</h1>
        </div>
        <span className={`guide-status guide-status--${session.status}`}>{session.status === 'live' ? 'Live now' : 'Scheduled'}</span>
      </div>
      {session.routeDescription && <p className="guide-session-lede">{session.routeDescription}</p>}
      <section className="join-guide" aria-label="Guide">
        {session.guide?.profilePhotoUrl && <img src={session.guide.profilePhotoUrl} alt={`${guideName(session)} profile`} />}
        <div>
          <strong>{guideName(session)}</strong>
          {session.guide?.verificationStatus === 'verified' && <span>Verified guide</span>}
          {session.guide?.bio && <span>{session.guide.bio}</span>}
        </div>
      </section>
      <dl className="guide-session-summary" aria-label="Public guided journey summary">
        <Summary label="Time" value={sessionTimeText(session)} />
        <Summary label="Meeting point" value={meetingPointText(session.meetingPoint)} />
        <Summary label="Languages" value={languageText(session.languages)} />
        <Summary label="Distance" value={formatDistance(session.distanceMeters)} />
        <Summary label="Duration" value={formatDuration(session.durationSeconds)} />
        <Summary label="People" value={`${session.participantCount || 0}/${session.maxParticipants || 0}`} />
      </dl>
      {session.geometry && (
        <section className="guide-session-map-section" aria-label={`Route map for ${participantTitle(session)}`}>
          <RouteMap geometry={session.geometry} stops={stops} routeSource={session.routeSource} className="guide-session-map" showMarkerDetails={false} />
        </section>
      )}
      <ol className="join-stop-list" aria-label="Stops">
        {stops.map((stop, index) => (
          <li key={`${stop.placeId}-${index}`}>
            <strong>{String(index + 1).padStart(2, '0')}</strong>
            <span>{stopName(stop, 'Stop')}</span>
          </li>
        ))}
      </ol>
      {joinError && <p className="guide-inline-error" role="alert">{joinError}</p>}
      <div className="guide-session-actions">
        {session.isFull && <p className="join-note" role="status">Session full</p>}
        {!currentUser && !session.isFull && <p className="join-note">Sign in to join this guided journey.</p>}
        <button type="button" className="builder-continue builder-continue--final pressable" disabled={session.isFull || joinStatus === 'joining'} aria-describedby={session.isFull ? 'public-session-full-note' : undefined} onClick={() => void join()}>
          {session.isFull ? 'Session full' : joinStatus === 'joining' ? 'Joining...' : currentUser ? 'Join guided journey' : 'Sign in to join'}
        </button>
        {session.isFull && <span id="public-session-full-note" className="sr-only">This guided journey is full.</span>}
      </div>
    </section>
  );
}

function GuidedSessionGroup({ title, sessions, onOpenSession }) {
  return (
    <section className="guided-session-group" aria-labelledby={`guided-${title.toLowerCase()}`}>
      <h2 id={`guided-${title.toLowerCase()}`}>{title}</h2>
      <div className="guided-session-list">
        {sessions.map(session => (
          <button key={session.id} type="button" className="guided-session-row pressable" onClick={() => onOpenSession?.(session)}>
            <span className={`guide-status guide-status--${session.status}`}>{STATUS_LABELS[session.status] || session.status}</span>
            <strong>{participantTitle(session)}</strong>
            <small>{guideName(session)} - {sessionTimeText(session)}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function ParticipantSessionView({ session, error, syncError = '', syncing = false, announcement = '', onBack, onRefresh }) {
  const stops = stopRows(session);
  const currentIndex = boundedCurrentIndex(session, stops);
  const currentStop = currentIndex == null ? null : stops[currentIndex];
  const isScheduled = session.status === 'scheduled';
  const isLive = session.status === 'live';
  const isEnded = session.status === 'ended';
  const isCancelled = session.status === 'cancelled';
  const heading = isScheduled
    ? 'Waiting for the guide to start'
    : isLive
      ? 'Guided journey is live'
      : isEnded
        ? 'Guided journey completed'
        : 'This guided journey was cancelled';

  return (
    <section className={`guided-journey-screen guided-journey-screen--${session.status}`} aria-labelledby="participant-session-title">
      <BackButton onBack={onBack} />
      <div className="guide-session-title-row">
        <div>
          <p className="stop-label">{isLive ? 'Live guided journey' : 'My guided journey'}</p>
          <h1 id="participant-session-title">{participantTitle(session)}</h1>
        </div>
        <span className={`guide-status guide-status--${session.status}`}>{STATUS_LABELS[session.status] || session.status}</span>
      </div>
      <section className="guided-journey-state" aria-label="Session state">
        <p className="stop-label">{isLive && currentIndex != null ? `Stop ${currentIndex + 1} of ${stops.length}` : sessionTimeText(session)}</p>
        <h2>{heading}</h2>
        <p>{isLive && currentStop ? stopName(currentStop, 'Current stop') : meetingPointText(session.meetingPoint)}</p>
      </section>
      {error && <p className="guide-inline-error" role="alert">{error}</p>}
      <section className="join-guide" aria-label="Guide">
        {session.guide?.profilePhotoUrl && <img src={session.guide.profilePhotoUrl} alt="" />}
        <div>
          <strong>{guideName(session)}</strong>
          {session.guide?.bio && <span>{session.guide.bio}</span>}
        </div>
      </section>
      <dl className="guide-session-summary" aria-label="Guided journey summary">
        <Summary label="Time" value={sessionTimeText(session)} />
        <Summary label="Meeting point" value={meetingPointText(session.meetingPoint)} />
        <Summary label="People" value={`${session.participantCount || 0}/${session.maxParticipants || 0}`} />
        <Summary label="Stops" value={stops.length} />
      </dl>
      {session.geometry && (
        <section className="guide-session-map-section" aria-label="Route overview">
          <RouteMap geometry={session.geometry} stops={stops} progress={{ currentStopIndex: currentIndex ?? 0 }} routeSource={session.routeSource} className="guide-session-map" showMarkerDetails={false} />
        </section>
      )}
      {isLive && currentStop && (
        <section className="guided-current-stop" aria-label="Current stop">
          <p className="stop-label">Current</p>
          <h2>{stopName(currentStop, 'Current stop')}</h2>
          <p>Follow your guide. This screen updates automatically while the journey is active.</p>
        </section>
      )}
      <StopTimeline stops={stops} currentIndex={currentIndex} ended={isEnded} />
      <p className={`guide-sync-note${syncError ? ' guide-sync-note--warning' : ''}`}>{syncError || (syncing ? 'Syncing...' : `Updates every ${PARTICIPANT_SESSION_POLL_MS / 1000} seconds while active.`)}</p>
      {announcement && <p className="sr-only" aria-live="polite">{announcement}</p>}
      <div className="guide-session-actions">
        <button type="button" className="updated-secondary pressable" onClick={onRefresh}>Refresh</button>
      </div>
    </section>
  );
}

function StopTimeline({ stops, currentIndex, ended = false }) {
  return (
    <ol className="guided-stop-timeline" aria-label="Guided journey stops">
      {stops.map((stop, index) => {
        const state = ended ? 'completed' : currentIndex == null ? 'upcoming' : index < currentIndex ? 'completed' : index === currentIndex ? 'current' : 'upcoming';
        const label = { completed: 'Completed', current: 'Current', upcoming: 'Upcoming' }[state];
        return (
          <li key={`${stop.placeId}-${index}`} className={`guided-stop guided-stop--${state}`}>
            <span className="guided-stop__marker" aria-hidden="true">{index + 1}</span>
            <div>
              <strong>{stopName(stop, 'Stop')}</strong>
              <span>{label}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function GuideSessionShareSheet({ joinCode, sessionTitle, open, onClose }) {
  const code = normalizeJoinCode(joinCode);
  const shareUrl = code ? buildGuideSessionJoinUrl(code) : null;
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [feedback, setFeedback] = useState('');
  const browserNavigator = globalThis.navigator;
  const canShare = typeof browserNavigator?.share === 'function';

  useEffect(() => {
    let cancelled = false;
    setQrDataUrl('');
    if (!open || !shareUrl) return undefined;
    QRCode.toDataURL(shareUrl, { margin: 2, width: 192, color: { dark: '#153B32', light: '#FFFFFF' } })
      .then(dataUrl => { if (!cancelled) setQrDataUrl(dataUrl); })
      .catch(() => { if (!cancelled) setFeedback('Could not prepare QR code.'); });
    return () => { cancelled = true; };
  }, [open, shareUrl]);

  if (!open) return null;

  const copy = async (value, successMessage) => {
    setFeedback('');
    try {
      if (!browserNavigator?.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await browserNavigator.clipboard.writeText(value);
      setFeedback(successMessage);
    } catch {
      setFeedback(successMessage.includes('code') ? "Couldn't copy code" : "Couldn't copy link");
    }
  };

  const share = async () => {
    if (!canShare || !shareUrl) return;
    try {
      await browserNavigator.share({
        title: sessionTitle || 'QudsPath guided journey',
        text: 'Preview and join this QudsPath guided journey.',
        url: shareUrl,
      });
      setFeedback('Share sheet opened');
    } catch {
      setFeedback("Couldn't open share sheet");
    }
  };

  return (
    <div className="guide-share-overlay" role="presentation">
      <button type="button" className="guide-share-backdrop" aria-label="Close share session sheet" onClick={onClose} />
      <section className="guide-share-sheet" role="dialog" aria-modal="true" aria-labelledby="guide-share-title">
        <span className="guide-share-handle" aria-hidden="true" />
        <p className="stop-label">Share session</p>
        <h2 id="guide-share-title">Share guided journey</h2>
        <p>Guests can scan this code or open the link to preview and join the session.</p>
        <div className="guide-share-qr" aria-label={`QR code for joining ${sessionTitle || 'this guided journey'}`}>
          {qrDataUrl ? <img src={qrDataUrl} alt="" /> : <span>Preparing QR...</span>}
        </div>
        <dl className="guide-share-code">
          <dt>Session code</dt>
          <dd>{code || 'Unavailable'}</dd>
        </dl>
        <div className="guide-session-actions">
          <button type="button" className="builder-continue builder-continue--final pressable" disabled={!shareUrl} onClick={() => copy(shareUrl, 'Link copied')}>Copy link</button>
          <button type="button" className="updated-secondary pressable" disabled={!code} onClick={() => copy(code, 'Session code copied')}>Copy code</button>
          {canShare && <button type="button" className="updated-secondary pressable" disabled={!shareUrl} onClick={() => void share()}>Share</button>}
          <button type="button" className="guide-editor-back pressable" onClick={onClose}>Close</button>
        </div>
        {feedback && <p className="join-note" role="status" aria-live="polite">{feedback}</p>}
      </section>
    </div>
  );
}

export function GuideSessionCreate({ route, onBack, onOpenSessions, onOpenLiveSession }) {
  const privateRoute = route?.visibility === 'private';
  const [scheduledAt, setScheduledAt] = useState('');
  const [visibility, setVisibility] = useState(privateRoute ? 'private' : (route?.visibility || 'public'));
  const [maxParticipants, setMaxParticipants] = useState(20);
  const [created, setCreated] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [confirmStart, setConfirmStart] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const actionRef = useRef(null);
  const stopCount = route?.stops?.length || 0;
  const invalidMax = !Number.isInteger(Number(maxParticipants)) || Number(maxParticipants) < 1 || Number(maxParticipants) > 50;

  useEffect(() => {
    if (privateRoute) setVisibility('private');
  }, [privateRoute]);

  const createSession = async event => {
    event.preventDefault();
    if (!route?.id || invalidMax || actionRef.current) return;
    actionRef.current = 'saving';
    setStatus('saving');
    setError('');
    try {
      const response = await createGuideSession({
        guideRouteId: route.id,
        scheduledAt: toIsoDate(scheduledAt),
        visibility,
        maxParticipants: Number(maxParticipants),
      });
      setCreated(response.data);
      setStatus('created');
    } catch (requestError) {
      setError(requestError.message || 'Could not create this session.');
      setStatus('idle');
    } finally {
      actionRef.current = null;
    }
  };

  const startNow = async () => {
    if (!created?.id || actionRef.current === 'starting') return;
    if (isFutureSession(created) && !confirmStart) {
      setConfirmStart(true);
      return;
    }
    actionRef.current = 'starting';
    setStatus('starting');
    setError('');
    try {
      const response = await startGuideSession(created.id);
      onOpenLiveSession?.(response.data);
    } catch (requestError) {
      setError(requestError.message || 'Could not start this session.');
      setStatus('created');
      actionRef.current = null;
    }
  };

  if (!route?.id) {
    return (
      <section className="guide-session-screen">
        <BackButton onBack={onBack} />
        <State title="Choose a published route first" body="Sessions are created from published guide routes." action="Back to Guide" onAction={onBack} />
      </section>
    );
  }

  if (created) {
    return (
      <section className="guide-session-screen" aria-labelledby="guide-session-created-title">
        <BackButton onBack={onOpenSessions || onBack} label="Back to Sessions" />
        <p className="stop-label">Session Created</p>
        <h1 id="guide-session-created-title">{title(created)}</h1>
        {error && <p className="guide-inline-error" role="alert">{error}</p>}
        <dl className="guide-session-summary" aria-label="Created session summary">
          <Summary label="Time" value={formatDateTime(created.scheduledAt)} />
          <Summary label="Visibility" value={VISIBILITY_LABELS[created.visibility] || created.visibility} />
          <Summary label="Max participants" value={created.maxParticipants} />
          <Summary label="Session code" value={created.joinCode} />
        </dl>
        <div className="guide-session-actions">
          <button type="button" className="updated-secondary pressable" onClick={() => setShareOpen(true)}>Share session</button>
          <button type="button" className="builder-continue builder-continue--final pressable" disabled={status === 'starting'} onClick={() => void startNow()}>
            {status === 'starting' ? 'Starting...' : 'Start Now'}
          </button>
          <button type="button" className="guide-editor-back pressable" onClick={onOpenSessions || onBack}>Back to Sessions</button>
        </div>
        {confirmStart && (
          <ConfirmEnd
            title="This session is scheduled for later. Start now?"
            body={`${title(created)} is scheduled for ${formatDateTime(created.scheduledAt)}.`}
            confirmText="Start Now"
            cancelText="Cancel"
            busy={status === 'starting'}
            onConfirm={() => void startNow()}
            onDismiss={() => setConfirmStart(false)}
          />
        )}
        <GuideSessionShareSheet joinCode={created.joinCode} sessionTitle={title(created)} open={shareOpen} onClose={() => setShareOpen(false)} />
      </section>
    );
  }

  return (
    <section className="guide-session-screen" aria-labelledby="guide-session-create-title">
      <BackButton onBack={onBack} />
      <p className="stop-label">Create Session</p>
      <h1 id="guide-session-create-title">{routeTitle(route)}</h1>
      <p className="guide-session-lede">{stopCount} stops - {formatDuration(route.durationSeconds)} - {VISIBILITY_LABELS[route.visibility] || route.visibility}</p>
      {error && <p className="guide-inline-error" role="alert">{error}</p>}
      <form className="guide-session-form" onSubmit={createSession}>
        <label className="guide-field">
          <span>Date & Time</span>
          <input type="datetime-local" value={scheduledAt} onChange={event => setScheduledAt(event.target.value)} />
        </label>
        <fieldset className="guide-session-fieldset">
          <legend>Visibility</legend>
          <div className="guide-control-row">
            {['private', 'public'].map(value => (
              <button
                key={value}
                type="button"
                className="pressable"
                aria-pressed={visibility === value}
                disabled={privateRoute && value === 'public'}
                onClick={() => setVisibility(value)}
              >
                {VISIBILITY_LABELS[value]}
              </button>
            ))}
          </div>
          {privateRoute && <p>Private routes can only create private sessions.</p>}
        </fieldset>
        <label className="guide-field">
          <span>Max Participants</span>
          <input type="number" min="1" max="50" value={maxParticipants} onChange={event => setMaxParticipants(event.target.value)} />
          {invalidMax && <small>Use a number from 1 to 50.</small>}
        </label>
        <button type="submit" className="builder-continue builder-continue--final pressable" disabled={status === 'saving' || invalidMax}>
          {status === 'saving' ? 'Creating...' : 'Create Session'}
        </button>
      </form>
    </section>
  );
}

export function GuideSessionLive({ sessionId, initialSession, onBack, onOpenSessionDetails }) {
  return <GuideSessionDetail mode="live" sessionId={sessionId} initialSession={initialSession} onBack={onBack} onOpenSessionDetails={onOpenSessionDetails} />;
}

export function GuideSessionDetails({ sessionId, initialSession, onBack }) {
  return <GuideSessionDetail mode="details" sessionId={sessionId} initialSession={initialSession} onBack={onBack} />;
}

function GuideSessionDetail({ mode, sessionId, initialSession, onBack, onOpenSessionDetails }) {
  const [session, setSession] = useState(initialSession || null);
  const [status, setStatus] = useState(initialSession ? 'ready' : 'loading');
  const [error, setError] = useState('');
  const [ending, setEnding] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const endingRef = useRef(false);
  const advancingRef = useRef(false);
  const id = sessionId || initialSession?.id;

  const load = async () => {
    if (!id) return;
    setStatus('loading');
    setError('');
    try {
      const response = await getGuideSession(id);
      setSession(response.data);
      setStatus('ready');
    } catch (requestError) {
      setError(requestError.message || 'Could not load this session.');
      setStatus('error');
    }
  };

  useEffect(() => {
    if (!initialSession && id) void load();
  }, [id]);

  const endSession = async () => {
    if (!session?.id || endingRef.current) return;
    endingRef.current = true;
    setEnding(true);
    setError('');
    try {
      const response = await endGuideSession(session.id);
      setSession(response.data);
      setConfirmEnd(false);
      onOpenSessionDetails?.(response.data);
    } catch (requestError) {
      setError(requestError.message || 'Could not end this session.');
    } finally {
      endingRef.current = false;
      setEnding(false);
    }
  };

  const nextStop = async () => {
    if (!session?.id || advancingRef.current) return;
    advancingRef.current = true;
    setAdvancing(true);
    setError('');
    try {
      const response = await advanceGuideSessionToNextStop(session.id);
      setSession(response.data);
    } catch (requestError) {
      setError(requestError.message || 'Could not move to the next stop.');
    } finally {
      advancingRef.current = false;
      setAdvancing(false);
    }
  };

  if (status === 'loading') {
    return <section className="guide-session-screen"><BackButton onBack={onBack} /><State title="Loading session" body="Please wait while this session loads." /></section>;
  }

  if (status === 'error' || !session) {
    return <section className="guide-session-screen"><BackButton onBack={onBack} /><State title="Could not load session" body={error || 'Check your connection and try again.'} action="Retry" onAction={load} /></section>;
  }

  const snapshot = session.routeSnapshot || {};
  const stops = snapshot.stops || [];
  const isLive = session.status === 'live';
  const isShareable = session.status === 'scheduled' || session.status === 'live';
  const currentIndex = session.currentStopIndex ?? 0;
  const currentStop = stops[currentIndex] || null;
  const finalStop = isLive && stops.length > 0 && currentIndex >= stops.length - 1;
  const nextStopLabel = !finalStop && stops[currentIndex + 1] ? (stops[currentIndex + 1].guideNotes || `Stop ${currentIndex + 2}`) : '';
  const pastDuration = durationBetween(session.startedAt, session.endedAt);

  return (
    <section className="guide-session-screen" aria-labelledby="guide-session-title">
      <BackButton onBack={onBack} label={mode === 'live' ? 'Back to Sessions' : 'Back'} />
      <div className="guide-session-title-row">
        <div>
          <p className="stop-label">{isLive ? 'Live Session' : 'Session'}</p>
          <h1 id="guide-session-title">{title(session)}</h1>
        </div>
        <span className={`guide-status guide-status--${session.status}`}>{STATUS_LABELS[session.status] || session.status}</span>
      </div>
      {error && <p className="guide-inline-error" role="alert">{error}</p>}

      <dl className="guide-session-summary" aria-label="Session summary">
        {(session.status === 'live' || session.status === 'ended') && <Summary label="Started" value={formatDateTime(session.startedAt)} />}
        {session.status === 'ended' && <Summary label="Ended" value={formatDateTime(session.endedAt)} />}
        {session.status === 'cancelled' && <Summary label="Cancelled" value={formatDateTime(session.cancelledAt)} />}
        {(session.status === 'scheduled' || session.status === 'cancelled') && <Summary label="Scheduled" value={formatDateTime(session.scheduledAt)} />}
        {pastDuration && <Summary label="Duration" value={pastDuration} />}
        <Summary label="Visibility" value={VISIBILITY_LABELS[session.visibility] || session.visibility} />
        <Summary label="People" value={`${session.participantCount || 0}/${session.maxParticipants}`} />
        <Summary label="Session code" value={session.joinCode} />
      </dl>

      <section className="guide-session-map-section" aria-label="Session route map">
        <RouteMap geometry={snapshot.geometry} stops={stops} progress={{ currentStopIndex: currentIndex }} routeSource={snapshot.routeSource} className="guide-session-map" showMarkerDetails={false} />
      </section>

      <section className="guide-session-current" aria-label="Current stop">
        <p className="stop-label">{isLive ? 'Current Stop' : 'Route Progress'}</p>
        <h2>{currentStop ? `Stop ${currentIndex + 1} of ${stops.length}` : 'No current stop'}</h2>
        <p>{currentStop?.guideNotes || `${Math.min(currentIndex + 1, stops.length || 1)} of ${stops.length || 0} stops`}</p>
        {isLive && nextStopLabel && <p>Next: {nextStopLabel}</p>}
        {finalStop && <p>Final stop. End the session when the group is finished.</p>}
      </section>

      <section className="guide-session-stops" aria-label="Route stops">
        <h2>{isLive ? 'Remaining Stops' : 'Route Stops'}</h2>
        <ol>
          {stops.map((stop, index) => (
            <li key={`${stop.placeId}-${index}`} className={index === currentIndex ? 'is-current' : ''}>
              <strong>Stop {index + 1}</strong>
              <span>{stop.guideNotes || stop.placeId}</span>
            </li>
          ))}
        </ol>
      </section>

      {isShareable && !isLive && (
        <div className="guide-session-actions">
          <button type="button" className="updated-secondary pressable" onClick={() => setShareOpen(true)}>Share session</button>
        </div>
      )}

      {isLive && (
        <div className="guide-session-actions">
          {!finalStop && (
            <button type="button" className="builder-continue builder-continue--final pressable" disabled={advancing} onClick={() => void nextStop()}>
              {advancing ? 'Advancing...' : 'Next Stop'}
            </button>
          )}
          <button type="button" className={finalStop ? 'builder-continue builder-continue--final pressable' : 'updated-secondary updated-secondary--danger pressable'} disabled={ending} onClick={() => setConfirmEnd(true)}>
            End Session
          </button>
          <button type="button" className="updated-secondary pressable" onClick={() => setShareOpen(true)}>Share</button>
        </div>
      )}

      {confirmEnd && (
        <ConfirmEnd
          title="End this guided session?"
          body="Participants will no longer see it as live."
          confirmText="End Session"
          cancelText="Keep Session Live"
          busy={ending}
          danger
          onConfirm={() => void endSession()}
          onDismiss={() => setConfirmEnd(false)}
        />
      )}
      <GuideSessionShareSheet joinCode={session.joinCode} sessionTitle={title(session)} open={shareOpen} onClose={() => setShareOpen(false)} />
    </section>
  );
}

function BackButton({ onBack, label = 'Back' }) {
  return <button type="button" className="guide-editor-back pressable" onClick={onBack}>{label}</button>;
}

function Summary({ label, value }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function State({ title, body, action, onAction }) {
  return (
    <div className="guide-route-state" role="status">
      <span className="guide-route-state__icon" aria-hidden="true">S</span>
      <h2>{title}</h2>
      <p>{body}</p>
      {onAction && <button type="button" className="builder-continue builder-continue--final pressable" onClick={onAction}>{action}</button>}
    </div>
  );
}

function ConfirmEnd({ title, body, confirmText, cancelText, busy, danger = false, onConfirm, onDismiss }) {
  return (
    <div className="journey-confirm-overlay" role="presentation">
      <button type="button" className="journey-confirm-backdrop" aria-label="Close session confirmation" onClick={busy ? undefined : onDismiss} />
      <section className={`journey-confirm-dialog${danger ? ' journey-confirm-dialog--danger' : ''}`} role="dialog" aria-modal="true" aria-labelledby="guide-session-confirm-title">
        <span className={`journey-confirm-icon${danger ? ' journey-confirm-icon--danger' : ''}`} aria-hidden="true">S</span>
        <p className="stop-label">Session</p>
        <h2 id="guide-session-confirm-title">{title}</h2>
        <p>{body}</p>
        <div className="journey-confirm-actions">
          <button type="button" className={`updated-secondary${danger ? ' updated-secondary--danger' : ''} pressable`} disabled={busy} onClick={onConfirm}>
            {busy ? 'Working...' : confirmText}
          </button>
          <button type="button" className="builder-continue builder-continue--final pressable" disabled={busy} onClick={onDismiss}>
            {cancelText}
          </button>
        </div>
      </section>
    </div>
  );
}
