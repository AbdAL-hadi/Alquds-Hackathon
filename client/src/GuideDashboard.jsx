import { useEffect, useMemo, useRef, useState } from 'react';
import { archiveGuideRoute, deleteGuideRoute, getGuideRoutes } from './guideRoutesApi.js';
import { cancelGuideSession, getGuideSessions, startGuideSession } from './guideSessionsApi.js';

const FILTERS = [
  ['all', 'All'],
  ['draft', 'Draft'],
  ['published', 'Published'],
  ['archived', 'Archived'],
];

const SESSION_FILTERS = [
  ['upcoming', 'Upcoming'],
  ['live', 'Live'],
  ['past', 'Past'],
];

const STATUS_LABELS = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
  scheduled: 'Scheduled',
  live: 'Live',
  ended: 'Ended',
  cancelled: 'Cancelled',
};

const VISIBILITY_LABELS = {
  public: 'Public',
  private: 'Private',
};

const LANGUAGE_LABELS = {
  ar: 'Arabic',
  en: 'English',
};

export function guideRouteCounts(routes = []) {
  return {
    draft: routes.filter(route => route.status === 'draft').length,
    published: routes.filter(route => route.status === 'published').length,
    archived: routes.filter(route => route.status === 'archived').length,
  };
}

export function filterGuideRoutes(routes = [], filter = 'all') {
  return filter === 'all' ? routes : routes.filter(route => route.status === filter);
}

export function filterGuideSessions(sessions = [], filter = 'upcoming') {
  if (filter === 'live') return sessions.filter(session => session.status === 'live');
  if (filter === 'past') return sessions.filter(session => session.status === 'ended' || session.status === 'cancelled');
  return sessions.filter(session => session.status === 'scheduled');
}

function routeTitle(route) {
  return route?.title || 'Untitled route';
}

function sessionTitle(session) {
  return session?.routeSnapshot?.title || 'Untitled session';
}

function formatLanguages(route) {
  const languages = route?.languages || [];
  return languages.length ? languages.map(language => LANGUAGE_LABELS[language] || language).join(' / ') : 'No language set';
}

function formatDistance(value) {
  return Number.isFinite(value) && value > 0 ? `${(value / 1000).toFixed(1)} km` : null;
}

function formatDuration(value) {
  return Number.isFinite(value) && value > 0 ? `${Math.round(value / 60)} min` : null;
}

function formatDateTime(value) {
  if (!value) return 'Start anytime';
  try {
    return new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
  } catch {
    return 'Start anytime';
  }
}

function formatUpdated(route) {
  if (!route?.updatedAt) return '';
  try {
    return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(route.updatedAt));
  } catch {
    return '';
  }
}

function isFutureSession(session) {
  return session?.scheduledAt && new Date(session.scheduledAt).getTime() > Date.now() + 60_000;
}

export default function GuideDashboard({
  currentUser,
  onCreateRoute,
  onEditRoute,
  onCreateSession,
  onOpenLiveSession,
  onOpenSessionDetails,
  initialRoutes = null,
  initialSessions = null,
  initialStatus = null,
  initialSessionsStatus = null,
  initialError = '',
  initialSessionsError = '',
  initialFilter = 'all',
  initialSection = 'routes',
}) {
  const [section, setSection] = useState(initialSection);
  const [routes, setRoutes] = useState(initialRoutes || []);
  const [sessions, setSessions] = useState(initialSessions || []);
  const [status, setStatus] = useState(initialStatus || (initialRoutes ? 'ready' : 'loading'));
  const [sessionsStatus, setSessionsStatus] = useState(initialSessionsStatus || (initialSessions ? 'ready' : 'loading'));
  const [error, setError] = useState(initialError);
  const [sessionsError, setSessionsError] = useState(initialSessionsError);
  const [filter, setFilter] = useState(initialFilter);
  const [sessionFilter, setSessionFilter] = useState('upcoming');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingSessionAction, setPendingSessionAction] = useState(null);
  const [busyRouteId, setBusyRouteId] = useState(null);
  const [busySessionId, setBusySessionId] = useState(null);
  const routeActionRef = useRef(null);
  const sessionActionRef = useRef(null);
  const guideProfile = currentUser?.guideProfile || {};
  const isVerified = guideProfile.verificationStatus === 'verified';
  const displayName = guideProfile.publicName || currentUser?.displayName || currentUser?.name || 'Guide';
  const counts = useMemo(() => guideRouteCounts(routes), [routes]);
  const visibleRoutes = useMemo(() => filterGuideRoutes(routes, filter), [routes, filter]);
  const visibleSessions = useMemo(() => filterGuideSessions(sessions, sessionFilter), [sessions, sessionFilter]);

  const loadRoutes = async () => {
    setStatus('loading');
    setError('');
    try {
      const response = await getGuideRoutes();
      setRoutes(response.data || []);
      setStatus('ready');
    } catch (requestError) {
      setError(requestError.message || 'Could not load guide routes.');
      setStatus('error');
    }
  };

  const loadSessions = async () => {
    setSessionsStatus('loading');
    setSessionsError('');
    try {
      const response = await getGuideSessions();
      setSessions(response.data || []);
      setSessionsStatus('ready');
    } catch (requestError) {
      setSessionsError(requestError.message || 'Could not load guided sessions.');
      setSessionsStatus('error');
    }
  };

  useEffect(() => {
    if (!initialRoutes) void loadRoutes();
    if (!initialSessions) void loadSessions();
  }, []);

  const deleteRoute = async route => {
    if (!route?.id || routeActionRef.current) return;
    routeActionRef.current = route.id;
    setBusyRouteId(route.id);
    setError('');
    try {
      await deleteGuideRoute(route.id);
      setRoutes(current => current.filter(item => item.id !== route.id));
      setPendingDelete(null);
    } catch (requestError) {
      setError(requestError.message || 'Could not delete this route.');
    } finally {
      routeActionRef.current = null;
      setBusyRouteId(null);
    }
  };

  const archiveRoute = async route => {
    if (!route?.id || routeActionRef.current) return;
    routeActionRef.current = route.id;
    setBusyRouteId(route.id);
    setError('');
    try {
      const response = await archiveGuideRoute(route.id);
      setRoutes(current => current.map(item => (item.id === route.id ? response.data : item)));
    } catch (requestError) {
      setError(requestError.message || 'Could not archive this route.');
    } finally {
      routeActionRef.current = null;
      setBusyRouteId(null);
    }
  };

  const startSession = async session => {
    if (!session?.id || sessionActionRef.current) return;
    if (isFutureSession(session)) {
      setPendingSessionAction({ type: 'start', session });
      return;
    }
    await runStartSession(session);
  };

  const runStartSession = async session => {
    if (!session?.id || sessionActionRef.current) return;
    sessionActionRef.current = session.id;
    setBusySessionId(session.id);
    setSessionsError('');
    try {
      const response = await startGuideSession(session.id);
      setSessions(current => current.map(item => (item.id === session.id ? response.data : item)));
      setPendingSessionAction(null);
      onOpenLiveSession?.(response.data);
    } catch (requestError) {
      setSessionsError(requestError.message || 'Could not start this session.');
    } finally {
      sessionActionRef.current = null;
      setBusySessionId(null);
    }
  };

  const runCancelSession = async session => {
    if (!session?.id || sessionActionRef.current) return;
    sessionActionRef.current = session.id;
    setBusySessionId(session.id);
    setSessionsError('');
    try {
      const response = await cancelGuideSession(session.id);
      setSessions(current => current.map(item => (item.id === session.id ? response.data : item)));
      setPendingSessionAction(null);
      setSessionFilter('past');
    } catch (requestError) {
      setSessionsError(requestError.message || 'Could not cancel this session.');
    } finally {
      sessionActionRef.current = null;
      setBusySessionId(null);
    }
  };

  const hasRoutes = routes.length > 0;
  const emptyFilter = status === 'ready' && hasRoutes && visibleRoutes.length === 0;

  return (
    <section className="guide-dashboard" aria-labelledby="guide-dashboard-title">
      <header className="guide-dashboard__header">
        <p className="stop-label">Tour Guide</p>
        <div className="guide-dashboard__title-row">
          <div>
            <h1 id="guide-dashboard-title">Guide</h1>
            <p>Create routes and run guided sessions.</p>
          </div>
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={section === 'routes' ? onCreateRoute : () => setSection('routes')}>
            {section === 'routes' ? 'Create Route' : 'View Routes'}
          </button>
        </div>
      </header>

      <section className="guide-identity" aria-label="Guide profile summary">
        <div>
          <strong>{displayName}</strong>
          <span>Tour Guide</span>
        </div>
        {isVerified ? (
          <span className="guide-identity__verified">Verified Guide</span>
        ) : (
          <p>Prepare routes now. Publishing requires guide verification.</p>
        )}
      </section>

      <div className="guide-section-tabs" role="tablist" aria-label="Guide sections">
        {['routes', 'sessions'].map(id => (
          <button key={id} type="button" className="pressable" role="tab" aria-selected={section === id} onClick={() => setSection(id)}>
            {id === 'routes' ? 'Routes' : 'Sessions'}
          </button>
        ))}
      </div>

      {section === 'routes' ? (
        <RoutesView
          counts={counts}
          status={status}
          error={error}
          filter={filter}
          visibleRoutes={visibleRoutes}
          hasRoutes={hasRoutes}
          emptyFilter={emptyFilter}
          busyRouteId={busyRouteId}
          onFilter={setFilter}
          onRetry={loadRoutes}
          onCreateRoute={onCreateRoute}
          onEditRoute={onEditRoute}
          onCreateSession={onCreateSession}
          onDelete={setPendingDelete}
          onArchive={archiveRoute}
        />
      ) : (
        <SessionsView
          status={sessionsStatus}
          error={sessionsError}
          filter={sessionFilter}
          sessions={visibleSessions}
          busySessionId={busySessionId}
          onFilter={setSessionFilter}
          onRetry={loadSessions}
          onGoRoutes={() => setSection('routes')}
          onStart={startSession}
          onCancel={session => setPendingSessionAction({ type: 'cancel', session })}
          onOpenLive={onOpenLiveSession}
          onOpenDetails={onOpenSessionDetails}
        />
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete this draft route?"
          label="Delete draft"
          body={<><strong>{routeTitle(pendingDelete)}</strong> will be removed. Published routes can be archived instead.</>}
          danger
          busy={busyRouteId === pendingDelete.id}
          confirmText="Delete Route"
          cancelText="Keep Route"
          onDismiss={() => setPendingDelete(null)}
          onConfirm={() => void deleteRoute(pendingDelete)}
        />
      )}

      {pendingSessionAction?.type === 'start' && (
        <ConfirmDialog
          title="This session is scheduled for later. Start now?"
          label="Start early"
          body={<>{sessionTitle(pendingSessionAction.session)} is scheduled for {formatDateTime(pendingSessionAction.session.scheduledAt)}.</>}
          busy={busySessionId === pendingSessionAction.session.id}
          confirmText="Start Now"
          cancelText="Cancel"
          onDismiss={() => setPendingSessionAction(null)}
          onConfirm={() => void runStartSession(pendingSessionAction.session)}
        />
      )}

      {pendingSessionAction?.type === 'cancel' && (
        <ConfirmDialog
          title="Cancel this scheduled session?"
          label="Cancel session"
          body={<><strong>{sessionTitle(pendingSessionAction.session)}</strong> will move to Past. Live sessions must be ended instead.</>}
          danger
          busy={busySessionId === pendingSessionAction.session.id}
          confirmText="Cancel Session"
          cancelText="Keep Scheduled"
          onDismiss={() => setPendingSessionAction(null)}
          onConfirm={() => void runCancelSession(pendingSessionAction.session)}
        />
      )}
    </section>
  );
}

function RoutesView({ counts, status, error, filter, visibleRoutes, hasRoutes, emptyFilter, busyRouteId, onFilter, onRetry, onCreateRoute, onEditRoute, onCreateSession, onDelete, onArchive }) {
  return (
    <>
      <section className="guide-route-summary" aria-label="Route summary">
        <Metric value={counts.draft} label="Draft" />
        <Metric value={counts.published} label="Published" />
        <Metric value={counts.archived} label="Archived" />
      </section>

      <div className="guide-route-filters" role="group" aria-label="Filter guide routes">
        {FILTERS.map(([id, label]) => (
          <button key={id} type="button" className="pressable" aria-pressed={filter === id} onClick={() => onFilter(id)}>
            {label}
          </button>
        ))}
      </div>

      {status === 'loading' && <State title="Loading routes" body="Please wait while your guided routes load." />}

      {status === 'error' && <State title="Could not load routes" body={error || 'Check your connection and try again.'} error onRetry={onRetry} />}

      {status === 'ready' && !hasRoutes && (
        <State title="Create your first guided route" body="Build a route from places in Jerusalem and prepare it for future guided journeys." action="Create Route" onAction={onCreateRoute} />
      )}

      {emptyFilter && <p className="guide-filter-empty" role="status">No {FILTERS.find(item => item[0] === filter)?.[1].toLowerCase()} routes yet.</p>}

      {status === 'ready' && visibleRoutes.length > 0 && (
        <div className="guide-route-list">
          {visibleRoutes.map(route => (
            <GuideRouteCard
              key={route.id}
              route={route}
              busy={busyRouteId === route.id}
              onEdit={() => onEditRoute?.(route)}
              onCreateSession={() => onCreateSession?.(route)}
              onDelete={() => onDelete(route)}
              onArchive={() => void onArchive(route)}
            />
          ))}
        </div>
      )}

      {error && status === 'ready' && <p className="guide-inline-error" role="alert">{error}</p>}
    </>
  );
}

function SessionsView({ status, error, filter, sessions, busySessionId, onFilter, onRetry, onGoRoutes, onStart, onCancel, onOpenLive, onOpenDetails }) {
  return (
    <>
      <div className="guide-route-filters" role="group" aria-label="Filter guide sessions">
        {SESSION_FILTERS.map(([id, label]) => (
          <button key={id} type="button" className="pressable" aria-pressed={filter === id} onClick={() => onFilter(id)}>
            {label}
          </button>
        ))}
      </div>

      {status === 'loading' && <State title="Loading sessions" body="Please wait while your guided sessions load." />}

      {status === 'error' && <State title="Could not load sessions" body={error || 'Check your connection and try again.'} error onRetry={onRetry} />}

      {status === 'ready' && sessions.length === 0 && (
        <State title="No guided sessions yet." body="Create one from a published route when you are ready to guide." action="View Published Routes" onAction={onGoRoutes} />
      )}

      {status === 'ready' && sessions.length > 0 && (
        <div className="guide-route-list">
          {sessions.map(session => (
            <GuideSessionRow
              key={session.id}
              session={session}
              busy={busySessionId === session.id}
              onStart={() => onStart(session)}
              onCancel={() => onCancel(session)}
              onOpenLive={() => onOpenLive?.(session)}
              onOpenDetails={() => onOpenDetails?.(session)}
            />
          ))}
        </div>
      )}

      {error && status === 'ready' && <p className="guide-inline-error" role="alert">{error}</p>}
    </>
  );
}

function Metric({ value, label }) {
  return (
    <div>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function State({ title, body, error = false, action = '', onAction, onRetry }) {
  return (
    <div className="guide-route-state" role={error ? 'alert' : 'status'}>
      <span className={`guide-route-state__icon${error ? ' guide-route-state__icon--error' : ''}`} aria-hidden="true"><RouteIcon /></span>
      <h2>{title}</h2>
      <p>{body}</p>
      {(onRetry || onAction) && (
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={onRetry || onAction}>
          {onRetry ? 'Retry' : action}
        </button>
      )}
    </div>
  );
}

function GuideRouteCard({ route, busy, onEdit, onCreateSession, onDelete, onArchive }) {
  const distance = formatDistance(route.distanceMeters);
  const duration = formatDuration(route.durationSeconds);
  const updated = formatUpdated(route);
  const stopCount = route.stops?.length || 0;
  return (
    <article className="guide-route-card">
      <div className="guide-route-card__main">
        <h2>{routeTitle(route)}</h2>
        <p>{stopCount} {stopCount === 1 ? 'stop' : 'stops'} - {formatLanguages(route)}</p>
      </div>
      <div className="guide-route-card__chips" aria-label="Route status">
        <span>{STATUS_LABELS[route.status] || route.status}</span>
        <span>{VISIBILITY_LABELS[route.visibility] || route.visibility}</span>
      </div>
      <dl className="guide-route-card__meta">
        {distance && <div><dt>Distance</dt><dd>{distance}</dd></div>}
        {duration && <div><dt>Duration</dt><dd>{duration}</dd></div>}
        {!route.geometry && <div><dt>Geometry</dt><dd>Not calculated yet</dd></div>}
        {updated && <div><dt>Updated</dt><dd>{updated}</dd></div>}
      </dl>
      <div className="guide-route-card__actions">
        <button type="button" className="pressable" onClick={onEdit}>{route.status === 'archived' ? 'View' : 'Edit'}</button>
        {route.status === 'published' && <button type="button" className="pressable" onClick={onCreateSession}>Create Session</button>}
        {route.status === 'draft' && <button type="button" className="pressable guide-action-danger" disabled={busy} onClick={onDelete}>{busy ? 'Deleting...' : 'Delete'}</button>}
        {route.status === 'published' && <button type="button" className="pressable guide-action-danger" disabled={busy} onClick={onArchive}>{busy ? 'Archiving...' : 'Archive'}</button>}
      </div>
    </article>
  );
}

function GuideSessionRow({ session, busy, onStart, onCancel, onOpenLive, onOpenDetails }) {
  const stopCount = session.routeSnapshot?.stops?.length || 0;
  const duration = formatDuration(session.routeSnapshot?.durationSeconds);
  return (
    <article className="guide-route-card guide-session-row">
      <div className="guide-route-card__main">
        <h2>{sessionTitle(session)}</h2>
        <p>{formatDateTime(session.scheduledAt)}</p>
      </div>
      <div className="guide-route-card__chips" aria-label="Session status">
        <span className={`guide-status guide-status--${session.status}`}>{STATUS_LABELS[session.status] || session.status}</span>
        <span>{VISIBILITY_LABELS[session.visibility] || session.visibility}</span>
      </div>
      <dl className="guide-route-card__meta">
        <div><dt>People</dt><dd>{session.participantCount || 0}/{session.maxParticipants}</dd></div>
        <div><dt>Stops</dt><dd>{stopCount}</dd></div>
        {duration && <div><dt>Duration</dt><dd>{duration}</dd></div>}
        <div><dt>Session code</dt><dd>{session.joinCode}</dd></div>
      </dl>
      <div className="guide-route-card__actions">
        {session.status === 'scheduled' && (
          <>
            <button type="button" className="pressable" disabled={busy} onClick={onStart}>{busy ? 'Starting...' : 'Start'}</button>
            <button type="button" className="pressable" onClick={onOpenDetails}>Manage/View</button>
            <button type="button" className="pressable guide-action-danger" disabled={busy} onClick={onCancel}>{busy ? 'Cancelling...' : 'Cancel'}</button>
          </>
        )}
        {session.status === 'live' && <button type="button" className="pressable" onClick={onOpenLive}>Open Live Session</button>}
        {session.status === 'ended' && <button type="button" className="pressable" onClick={onOpenDetails}>View Summary</button>}
        {session.status === 'cancelled' && <button type="button" className="pressable" onClick={onOpenDetails}>Cancelled</button>}
      </div>
    </article>
  );
}

function ConfirmDialog({ title, label, body, danger = false, busy, confirmText, cancelText, onDismiss, onConfirm }) {
  return (
    <div className="journey-confirm-overlay" role="presentation">
      <button type="button" className="journey-confirm-backdrop" aria-label={`Close ${label} confirmation`} onClick={busy ? undefined : onDismiss} />
      <section className={`journey-confirm-dialog${danger ? ' journey-confirm-dialog--danger' : ''}`} role="dialog" aria-modal="true" aria-labelledby="guide-confirm-title">
        <span className={`journey-confirm-icon${danger ? ' journey-confirm-icon--danger' : ''}`} aria-hidden="true"><RouteIcon /></span>
        <p className="stop-label">{label}</p>
        <h2 id="guide-confirm-title">{title}</h2>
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

function RouteIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="5.5" cy="17.5" r="2.5" />
      <circle cx="18.5" cy="6.5" r="2.5" />
      <path d="M5.5 15C5.5 10 9 8.5 13 8.5h3" />
      <path d="M14 5l4.5 1.5-1.5 4" />
    </svg>
  );
}
