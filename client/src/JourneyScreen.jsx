import { useEffect, useState } from 'react';
import RouteMap from './components/RouteMap.jsx';
import PlaceDetailsSheet from './components/PlaceDetailsSheet.jsx';
import { localizedValue } from './services/text.js';

const AR_ACTIVE_JOURNEY = 'الرحلة النشطة';
const AR_STOPS = 'مواقف';
const AR_PLANNED = 'مخطط';
const AR_ROUTE_STOPS = 'مواقف المسار';
const AR_ACCESSIBLE_ONLY = 'ميسّرة فقط';
const AR_LISTEN = 'استماع';
const AR_EMPTY = 'لا توجد مواقف متاحة لهذه الرحلة حتى الآن.';
const AR_CONTINUE = 'متابعة الرحلة';
const AR_START = 'بدء الرحلة';
const AR_VIEW = 'عرض الرحلة';
const AR_CANCEL = 'إلغاء الرحلة';
const AR_CANCELING = 'جاري الإلغاء...';
const AR_JOURNEYS = 'رحلاتك';
const AR_NO_JOURNEYS = 'لا توجد رحلات نشطة حالياً.';
const AR_PLAN_NEW = 'تخطيط رحلة أخرى';
const AR_JOURNEY_STOP = 'موقف في الرحلة';
const AR_ESTIMATED = 'تقديري';

export default function JourneyScreen({
  journey,
  journeys = [],
  loading = false,
  error = '',
  cancelingJourneyId = null,
  onSelectJourney,
  onContinue,
  onCancelJourney,
  onPlanNew,
  onNavigateToPlace,
}) {
  const visibleJourneys = journeys.filter(item => item.status !== 'archived');
  const stops = journey?.orderedStops || [];
  const progress = journey?.progress || { currentStopIndex: 0, visitedStops: [], skippedStops: [] };
  const [expanded, setExpanded] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const routeStops = stops.map((stop, index) => normalizeJourneyStop(stop, index, progress));
  const fallbackGeometry = journey?.fallbackGeometry || buildFallbackGeometry(stops);
  const completed = routeStops.filter(stop => stop.state === 'done').length;
  const duration = journey?.estimatedTotalDurationMinutes
    ? String(journey.estimatedTotalDurationMinutes) + ' min'
    : AR_ESTIMATED;
  const distance = journey?.distanceMeters
    ? (journey.distanceMeters / 1000).toFixed(1) + ' km'
    : AR_ESTIMATED;
  const canContinue = Boolean(journey && journey.status !== 'archived');

  useEffect(() => {
    const currentStop = routeStops[progress.currentStopIndex];
    setExpanded(currentStop?.placeId ? String(currentStop.placeId) : null);
  }, [journey?.id, progress.currentStopIndex]);

  return (
    <section className="journey-tab" aria-labelledby="journey-title">
      <header className="journey-tab-header">
        <p className="stop-label">{AR_ACTIVE_JOURNEY}</p>
        <div>
          <h1 id="journey-title">{journeyTitle(journey)}</h1>
          <button type="button" className="journey-menu pressable" aria-label="Plan new journey" onClick={onPlanNew}>+</button>
        </div>
        <p className="journey-progress-copy">
          <strong>{completed} / {routeStops.length} {AR_STOPS}</strong>
          <span>{duration} {AR_PLANNED} {'·'} {distance}</span>
        </p>
        <div className="journey-progress-bar" role="progressbar" aria-valuenow={completed} aria-valuemin="0" aria-valuemax={routeStops.length}>
          <i style={{ width: (routeStops.length ? (completed / routeStops.length) * 100 : 0) + '%' }} />
        </div>
      </header>

      <section className="journey-collection" aria-labelledby="journey-list-title">
        <div className="journey-route-head">
          <p id="journey-list-title" className="stop-label">{AR_JOURNEYS}</p>
          <button type="button" className="pressable" onClick={onPlanNew}>{AR_PLAN_NEW}</button>
        </div>
        {error && <p className="journey-error" role="alert">{error}</p>}
        {loading && <p className="journey-empty-state">Loading journeys...</p>}
        {!loading && visibleJourneys.length === 0 && <p className="journey-empty-state">{AR_NO_JOURNEYS}</p>}
        <div className="journey-card-list">
          {visibleJourneys.map(item => (
            <JourneySummaryCard
              key={item.id}
              summary={item}
              selected={item.id === journey?.id}
              canceling={cancelingJourneyId === item.id}
              onSelect={() => onSelectJourney?.(item.id)}
              onContinue={async () => {
                const selected = await onSelectJourney?.(item.id, 'journey');
                if (selected) onContinue?.(selected);
              }}
              onCancel={() => onCancelJourney?.(item.id)}
            />
          ))}
        </div>
      </section>

      {journey && (
        <RouteMap
          geometry={journey?.geometry}
          fallbackGeometry={fallbackGeometry}
          routeSource={journey?.routeSource}
          stops={stops}
          progress={progress}
          showLegend
          className="journey-real-map"
          onExplorePlace={setSelectedPlace}
        />
      )}

      <div className="journey-route-head">
        <p className="stop-label">{AR_ROUTE_STOPS}</p>
        <button type="button" className="pressable">{AR_ACCESSIBLE_ONLY}</button>
      </div>

      <div className="journey-timeline">
        {journey && routeStops.length ? routeStops.map(stop => (
          <article key={stop.placeId || stop.num} className={'journey-stop journey-stop--' + stop.state}>
            <span>{stop.state === 'done' ? <CheckIcon /> : String(stop.num).padStart(2, '0')}</span>
            <button type="button" className="pressable" aria-expanded={expanded === stop.placeId} onClick={() => setExpanded(expanded === stop.placeId ? null : stop.placeId)}>
              <div>
                <h2>{stop.name}</h2>
                <p lang="ar">{stop.arabic}</p>
              </div>
              <em>{stop.duration}</em>
            </button>
            {expanded === stop.placeId && (
              <div className="journey-stop-detail">
                <p>{stop.detail}</p>
                <button type="button" className="pressable">{AR_LISTEN} {'·'} 1:32</button>
              </div>
            )}
          </article>
        )) : (
          <p className="journey-empty-state">{AR_EMPTY}</p>
        )}
      </div>

      <footer className="journey-tab-actions">
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => onContinue?.(journey)} disabled={!canContinue}>
          {journey?.status === 'planned' ? AR_START : AR_CONTINUE}
        </button>
        {journey && (
          <button
            type="button"
            className="updated-secondary updated-secondary--danger pressable"
            disabled={cancelingJourneyId === journey.id || journey.status === 'archived'}
            onClick={() => {
              if (window.confirm('Cancel this journey? It will be archived and will no longer be active.')) onCancelJourney?.(journey.id);
            }}
          >
            {cancelingJourneyId === journey.id ? AR_CANCELING : AR_CANCEL}
          </button>
        )}
        <button type="button" className="updated-secondary pressable" onClick={onPlanNew}>
          {AR_PLAN_NEW}
        </button>
      </footer>
      {selectedPlace && (
        <PlaceDetailsSheet
          placeId={selectedPlace.placeId}
          initialPlace={selectedPlace}
          onClose={() => setSelectedPlace(null)}
          onNavigate={place => {
            setSelectedPlace(null);
            onNavigateToPlace?.(place);
          }}
        />
      )}
    </section>
  );
}

function JourneySummaryCard({ summary, selected, canceling, onSelect, onContinue, onCancel }) {
  const completed = summary.completedStopsCount ?? ((summary.visitedStopsCount || 0) + (summary.skippedStopsCount || 0));
  const total = summary.stopsCount || 0;
  const nextStop = summary.nextStopName || (completed < total ? `${AR_JOURNEY_STOP} ${completed + 1}` : null);
  const action = summary.status === 'planned' ? AR_START : summary.status === 'active' ? AR_CONTINUE : AR_VIEW;
  return (
    <article className={`journey-summary-card${selected ? ' journey-summary-card--selected' : ''}`}>
      <button type="button" className="journey-summary-card__main pressable" onClick={onSelect} aria-current={selected ? 'true' : undefined}>
        <span>
          <strong>{summary.title || AR_JOURNEY_STOP}</strong>
          <small>{summary.status} {'·'} {total} {AR_STOPS} {'·'} {completed}/{total}</small>
          {nextStop && <em>{nextStop}</em>}
        </span>
        <i style={{ width: (total ? (completed / total) * 100 : 0) + '%' }} />
      </button>
      <div className="journey-summary-card__actions">
        <button type="button" className="pressable" disabled={summary.status === 'archived'} onClick={onContinue}>{action}</button>
        <button type="button" className="pressable" disabled={canceling} onClick={() => {
          if (window.confirm('Cancel this journey? It will be archived and will no longer be active.')) onCancel();
        }}>{canceling ? AR_CANCELING : AR_CANCEL}</button>
      </div>
    </article>
  );
}

function journeyTitle(journey) {
  if (!journey) return AR_JOURNEYS;
  if (journey.title) return journey.title;
  const firstStop = journey.orderedStops?.[0];
  if (firstStop?.name?.en) return `${firstStop.name.en} journey`;
  if (firstStop?.name?.ar) return firstStop.name.ar;
  if (journey.interests?.length) return `${journey.interests.join(', ')} journey`;
  return AR_ACTIVE_JOURNEY;
}

function normalizeJourneyStop(stop, index, progress) {
  const id = String(stop.placeId);
  const completedIds = new Set([...(progress.visitedStops || []), ...(progress.skippedStops || [])].map(String));
  return {
    num: index + 1,
    placeId: id,
    name: localizedValue(stop.name, 'en') || stop.slug || AR_JOURNEY_STOP + ' ' + (index + 1),
    arabic: localizedValue(stop.name, 'ar') || stop.category || AR_JOURNEY_STOP,
    duration: String(stop.visitMinutesEstimate || 0) + ' min',
    detail: localizedValue(stop.description, 'ar') || 'يتوافق هذا الموقف مع تفضيلات رحلتك.',
    state: completedIds.has(id) ? 'done' : index === (progress.currentStopIndex ?? 0) ? 'current' : 'next',
  };
}

function buildFallbackGeometry(stops) {
  const coordinates = stops
    .map(stop => stop.location?.coordinates)
    .filter(coordinates => Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every(Number.isFinite));
  return coordinates.length >= 2 ? { type: 'LineString', coordinates } : null;
}

function CheckIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
}
