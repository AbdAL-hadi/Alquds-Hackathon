import { useEffect, useMemo, useState } from 'react';
import { archiveGuideRoute, deleteGuideRoute, getGuideRoutes } from './guideRoutesApi.js';

const FILTERS = [
  ['all', 'All'],
  ['draft', 'Draft'],
  ['published', 'Published'],
  ['archived', 'Archived'],
];

const STATUS_LABELS = {
  draft: 'Draft',
  published: 'Published',
  archived: 'Archived',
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

function routeTitle(route) {
  return route?.title || 'Untitled route';
}

function formatLanguages(route) {
  const languages = route?.languages || [];
  return languages.length ? languages.map(language => LANGUAGE_LABELS[language] || language).join(' / ') : 'No language set';
}

function formatDistance(route) {
  return Number.isFinite(route?.distanceMeters) && route.distanceMeters > 0
    ? `${(route.distanceMeters / 1000).toFixed(1)} km`
    : null;
}

function formatDuration(route) {
  return Number.isFinite(route?.durationSeconds) && route.durationSeconds > 0
    ? `${Math.round(route.durationSeconds / 60)} min`
    : null;
}

function formatUpdated(route) {
  if (!route?.updatedAt) return '';
  try {
    return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(route.updatedAt));
  } catch {
    return '';
  }
}

export default function GuideDashboard({
  currentUser,
  onCreateRoute,
  onEditRoute,
  initialRoutes = null,
  initialStatus = null,
  initialError = '',
  initialFilter = 'all',
}) {
  const [routes, setRoutes] = useState(initialRoutes || []);
  const [status, setStatus] = useState(initialStatus || (initialRoutes ? 'ready' : 'loading'));
  const [error, setError] = useState(initialError);
  const [filter, setFilter] = useState(initialFilter);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [busyRouteId, setBusyRouteId] = useState(null);
  const guideProfile = currentUser?.guideProfile || {};
  const isVerified = guideProfile.verificationStatus === 'verified';
  const displayName = guideProfile.publicName || currentUser?.displayName || currentUser?.name || 'Guide';
  const counts = useMemo(() => guideRouteCounts(routes), [routes]);
  const visibleRoutes = useMemo(() => filterGuideRoutes(routes, filter), [routes, filter]);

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

  useEffect(() => {
    if (initialRoutes) return;
    void loadRoutes();
  }, []);

  const deleteRoute = async route => {
    if (!route?.id || busyRouteId) return;
    setBusyRouteId(route.id);
    setError('');
    try {
      await deleteGuideRoute(route.id);
      setRoutes(current => current.filter(item => item.id !== route.id));
      setPendingDelete(null);
    } catch (requestError) {
      setError(requestError.message || 'Could not delete this route.');
    } finally {
      setBusyRouteId(null);
    }
  };

  const archiveRoute = async route => {
    if (!route?.id || busyRouteId) return;
    setBusyRouteId(route.id);
    setError('');
    try {
      const response = await archiveGuideRoute(route.id);
      setRoutes(current => current.map(item => (item.id === route.id ? response.data : item)));
    } catch (requestError) {
      setError(requestError.message || 'Could not archive this route.');
    } finally {
      setBusyRouteId(null);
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
            <p>Create and manage your guided routes.</p>
          </div>
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={onCreateRoute}>
            Create Route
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

      <section className="guide-route-summary" aria-label="Route summary">
        <Metric value={counts.draft} label="Draft" />
        <Metric value={counts.published} label="Published" />
        <Metric value={counts.archived} label="Archived" />
      </section>

      <div className="guide-route-filters" role="group" aria-label="Filter guide routes">
        {FILTERS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className="pressable"
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {status === 'loading' && (
        <div className="guide-route-state" role="status">
          <span className="guide-route-state__icon" aria-hidden="true"><RouteIcon /></span>
          <h2>Loading routes</h2>
          <p>Please wait while your guided routes load.</p>
        </div>
      )}

      {status === 'error' && (
        <div className="guide-route-state" role="alert">
          <span className="guide-route-state__icon guide-route-state__icon--error" aria-hidden="true"><RouteIcon /></span>
          <h2>Could not load routes</h2>
          <p>{error || 'Check your connection and try again.'}</p>
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => void loadRoutes()}>
            Retry
          </button>
        </div>
      )}

      {status === 'ready' && !hasRoutes && (
        <div className="guide-route-state guide-route-state--empty">
          <span className="guide-route-state__icon" aria-hidden="true"><RouteIcon /></span>
          <h2>Create your first guided route</h2>
          <p>Build a route from places in Jerusalem and prepare it for future guided journeys.</p>
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={onCreateRoute}>
            Create Route
          </button>
        </div>
      )}

      {emptyFilter && (
        <p className="guide-filter-empty" role="status">No {FILTERS.find(item => item[0] === filter)?.[1].toLowerCase()} routes yet.</p>
      )}

      {status === 'ready' && visibleRoutes.length > 0 && (
        <div className="guide-route-list">
          {visibleRoutes.map(route => (
            <GuideRouteCard
              key={route.id}
              route={route}
              busy={busyRouteId === route.id}
              onEdit={() => onEditRoute?.(route)}
              onDelete={() => setPendingDelete(route)}
              onArchive={() => void archiveRoute(route)}
            />
          ))}
        </div>
      )}

      {error && status === 'ready' && <p className="guide-inline-error" role="alert">{error}</p>}

      {pendingDelete && (
        <DeleteRouteDialog
          route={pendingDelete}
          deleting={busyRouteId === pendingDelete.id}
          onDismiss={() => setPendingDelete(null)}
          onConfirm={() => void deleteRoute(pendingDelete)}
        />
      )}
    </section>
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

function GuideRouteCard({ route, busy, onEdit, onDelete, onArchive }) {
  const distance = formatDistance(route);
  const duration = formatDuration(route);
  const updated = formatUpdated(route);
  const stopCount = route.stops?.length || 0;
  return (
    <article className="guide-route-card">
      <div className="guide-route-card__main">
        <h2>{routeTitle(route)}</h2>
        <p>{stopCount} {stopCount === 1 ? 'stop' : 'stops'} · {formatLanguages(route)}</p>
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
        {route.status === 'draft' && <button type="button" className="pressable" disabled={busy} onClick={onDelete}>{busy ? 'Deleting...' : 'Delete'}</button>}
        {route.status === 'published' && <button type="button" className="pressable" disabled={busy} onClick={onArchive}>{busy ? 'Archiving...' : 'Archive'}</button>}
      </div>
    </article>
  );
}

function DeleteRouteDialog({ route, deleting, onDismiss, onConfirm }) {
  return (
    <div className="journey-confirm-overlay" role="presentation">
      <button type="button" className="journey-confirm-backdrop" aria-label="Close delete route confirmation" onClick={deleting ? undefined : onDismiss} />
      <section className="journey-confirm-dialog journey-confirm-dialog--danger" role="dialog" aria-modal="true" aria-labelledby="delete-guide-route-title">
        <span className="journey-confirm-icon journey-confirm-icon--danger" aria-hidden="true"><RouteIcon /></span>
        <p className="stop-label">Delete draft</p>
        <h2 id="delete-guide-route-title">Delete this draft route?</h2>
        <p><strong>{routeTitle(route)}</strong> will be removed. Published routes can be archived instead.</p>
        <div className="journey-confirm-actions">
          <button type="button" className="updated-secondary updated-secondary--danger pressable" disabled={deleting} onClick={onConfirm}>
            {deleting ? 'Deleting...' : 'Delete Route'}
          </button>
          <button type="button" className="builder-continue builder-continue--final pressable" disabled={deleting} onClick={onDismiss}>
            Keep Route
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
