import { useEffect, useState } from 'react';
import RouteMap from './components/RouteMap.jsx';
import PlaceDetailsSheet from './components/PlaceDetailsSheet.jsx';
import { localizedValue } from './services/text.js';

const AR_STOPS = 'مواقف';
const AR_PLANNED = 'مخطط';
const AR_ROUTE_STOPS = 'مواقف المسار';
const AR_ACCESSIBLE_ONLY = 'ميسّرة فقط';
const AR_LISTEN = 'استماع';
const AR_CONTINUE = 'متابعة الرحلة';
const AR_START = 'بدء الرحلة';
const AR_VIEW = 'عرض الرحلة';
const AR_CANCEL = 'إلغاء الرحلة';
const AR_CANCELING = 'جاري الإلغاء...';
const AR_JOURNEYS = 'رحلاتك';
const AR_PLAN_NEW = 'تخطيط رحلة أخرى';
const AR_JOURNEY_STOP = 'موقف في الرحلة';
const AR_NO_JOURNEYS = 'لا توجد رحلات حالياً';
const AR_NO_JOURNEYS_EN = 'No journeys yet';
const AR_EMPTY_COPY = 'خطط رحلتك الأولى واكتشف القدس بطريقتك.';
const AR_EMPTY_COPY_EN = 'Plan your first journey and discover Jerusalem your way.';
const AR_PLAN_FIRST = 'خطط رحلتك الأولى';
const AR_PLAN_FIRST_EN = 'Plan Your First Journey';
const AR_LOADING = 'Loading journeys...';
const AR_TRY_AGAIN = 'Try Again';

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
  onPlanStay,
  trip,
  onOpenTrip,
  onRetry,
  onNavigateToPlace,
}) {
  const visibleJourneys = journeys.filter(item => item.status !== 'archived');
  const hasJourneys = visibleJourneys.length > 0;
  const isLoading = loading;
  const isError = Boolean(error);
  const isEmpty = !isLoading && !isError && !hasJourneys;

  if (isLoading) {
    return (
      <section className="journey-tab journey-tab--state" aria-labelledby="journey-loading-title">
        <div className="journey-state-card journey-state-card--loading" role="status">
          <span className="journey-state-icon" aria-hidden="true"><MapIcon /></span>
          <h1 id="journey-loading-title">{AR_LOADING}</h1>
          <p>Please wait while we load your saved journeys.</p>
        </div>
      </section>
    );
  }

  if (isError) {
    return (
      <section className="journey-tab journey-tab--state" aria-labelledby="journey-error-title">
        <div className="journey-state-card" role="alert">
          <span className="journey-state-icon journey-state-icon--error" aria-hidden="true"><MapIcon /></span>
          <h1 id="journey-error-title">Could not load journeys</h1>
          <p>{error}</p>
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={onRetry}>{AR_TRY_AGAIN}</button>
        </div>
      </section>
    );
  }

  if (isEmpty) {
    return (
      <section className="journey-tab journey-tab--state" aria-labelledby="journey-empty-title">
        <div className="journey-state-card journey-state-card--empty">
          <span className="journey-state-icon" aria-hidden="true"><MapIcon /></span>
          <h1 id="journey-empty-title">{AR_NO_JOURNEYS}<span>{AR_NO_JOURNEYS_EN}</span></h1>
          <p>{AR_EMPTY_COPY}<span>{AR_EMPTY_COPY_EN}</span></p>
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={onPlanNew}>
            {AR_PLAN_FIRST}
            <span>{AR_PLAN_FIRST_EN}</span>
          </button>
          <button type="button" className="overview-adjust pressable" onClick={onPlanStay}>Plan my full stay</button>
        </div>
      </section>
    );
  }

  return (
    <JourneyReadyState
      journey={journey}
      visibleJourneys={visibleJourneys}
      cancelingJourneyId={cancelingJourneyId}
      onSelectJourney={onSelectJourney}
      onContinue={onContinue}
      onCancelJourney={onCancelJourney}
      onPlanNew={onPlanNew}
      onPlanStay={onPlanStay}
      trip={trip}
      onOpenTrip={onOpenTrip}
      onNavigateToPlace={onNavigateToPlace}
    />
  );
}

function JourneyReadyState({ journey, visibleJourneys, cancelingJourneyId, onSelectJourney, onContinue, onCancelJourney, onPlanNew, onPlanStay, trip, onOpenTrip, onNavigateToPlace }) {
  const stops = journey?.orderedStops || [];
  const progress = journey?.progress || { currentStopIndex: 0, visitedStops: [], skippedStops: [] };
  const [expanded, setExpanded] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [pendingCancelJourney, setPendingCancelJourney] = useState(null);
  const routeStops = stops.map((stop, index) => normalizeJourneyStop(stop, index, progress));
  const fallbackGeometry = journey?.fallbackGeometry || buildFallbackGeometry(stops);
  const completed = routeStops.filter(stop => stop.state === 'done').length;
  const duration = journey?.estimatedTotalDurationMinutes ? String(journey.estimatedTotalDurationMinutes) + ' min' : '';
  const distance = journey?.distanceMeters ? (journey.distanceMeters / 1000).toFixed(1) + ' km' : '';
  const canContinue = Boolean(journey && stops.length > 0 && journey.status !== 'archived' && journey.status !== 'completed');

  useEffect(() => {
    const currentStop = routeStops[progress.currentStopIndex];
    setExpanded(currentStop?.placeId ? String(currentStop.placeId) : null);
  }, [journey?.id, progress.currentStopIndex]);

  return (
    <section className="journey-tab" aria-labelledby="journey-title">
      {journey && (
        <header className="journey-tab-header">
          <div>
            <h1 id="journey-title">{journeyTitle(journey)}</h1>
            <button type="button" className="journey-menu pressable" aria-label="Plan another journey" onClick={onPlanNew}>+</button>
          </div>
          <p className="journey-progress-copy">
            <strong>{completed} / {routeStops.length} {AR_STOPS}</strong>
            <span>{[duration, AR_PLANNED, distance].filter(Boolean).join(' · ')}</span>
          </p>
          <div className="journey-progress-bar" role="progressbar" aria-valuenow={completed} aria-valuemin="0" aria-valuemax={routeStops.length}>
            <i style={{ width: (routeStops.length ? (completed / routeStops.length) * 100 : 0) + '%' }} />
          </div>
        </header>
      )}

      <section className="journey-collection" aria-labelledby="journey-list-title">
        <div className="journey-route-head">
          <p id="journey-list-title" className="stop-label">{AR_JOURNEYS}</p>
          <button type="button" className="pressable" onClick={onPlanNew}>{AR_PLAN_NEW}</button>
        </div>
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
              onCancel={() => setPendingCancelJourney(item)}
            />
          ))}
        </div>
        <button type="button" className="trip-list-cta pressable" onClick={onPlanStay}>Plan a complete Jerusalem stay</button>
        {trip && <button type="button" className="trip-list-cta pressable" onClick={onOpenTrip}>View latest {trip.numberOfDays}-day trip</button>}
      </section>

      {journey && (
        <>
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

          <div className="journey-route-head">
            <p className="stop-label">{AR_ROUTE_STOPS}</p>
            <button type="button" className="pressable">{AR_ACCESSIBLE_ONLY}</button>
          </div>

          <div className="journey-timeline">
            {routeStops.map(stop => (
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
            ))}
          </div>

          <footer className="journey-tab-actions">
            {!stops.length && <p className="empty-note">Add a place from Explore to begin this journey.</p>}
            {canContinue && (
              <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => onContinue?.(journey)}>
                {journey?.status === 'planned' ? AR_START : AR_CONTINUE}
              </button>
            )}
            <button
              type="button"
              className="updated-secondary updated-secondary--danger pressable"
              disabled={cancelingJourneyId === journey.id}
              onClick={() => setPendingCancelJourney(journey)}
            >
              {cancelingJourneyId === journey.id ? AR_CANCELING : AR_CANCEL}
            </button>
          </footer>
        </>
      )}

      {pendingCancelJourney && (
        <CancelJourneyDialog
          journey={pendingCancelJourney}
          canceling={cancelingJourneyId === pendingCancelJourney.id}
          onDismiss={() => setPendingCancelJourney(null)}
          onConfirm={async () => {
            await onCancelJourney?.(pendingCancelJourney.id);
            setPendingCancelJourney(null);
          }}
        />
      )}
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

function CancelJourneyDialog({ journey, canceling, onDismiss, onConfirm }) {
  return (
    <div className="journey-confirm-overlay" role="presentation">
      <button type="button" className="journey-confirm-backdrop" aria-label="Close cancel journey confirmation" onClick={canceling ? undefined : onDismiss} />
      <section className="journey-confirm-dialog journey-confirm-dialog--danger" role="dialog" aria-modal="true" aria-labelledby="cancel-journey-title">
        <span className="journey-confirm-icon journey-confirm-icon--danger" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6l-1 14H6L5 6" />
            <path d="M10 11v5M14 11v5" />
          </svg>
        </span>
        <p className="stop-label">إلغاء الرحلة</p>
        <h2 id="cancel-journey-title">هل أنت متأكد من إلغاء الرحلة؟</h2>
        <p>سيتم أرشفة رحلة <strong>{journeyTitle(journey)}</strong> ولن تبقى رحلة نشطة. يمكنك إنشاء أو اختيار رحلة أخرى بعد ذلك.</p>
        <div className="journey-confirm-actions">
          <button type="button" className="updated-secondary updated-secondary--danger pressable" onClick={onConfirm} disabled={canceling}>
            {canceling ? AR_CANCELING : 'تأكيد الإلغاء'}
          </button>
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={onDismiss} disabled={canceling}>
            الاحتفاظ بالرحلة
          </button>
        </div>
      </section>
    </div>
  );
}
function JourneySummaryCard({ summary, selected, canceling, onSelect, onContinue, onCancel }) {
  const completed = summary.completedStopsCount ?? ((summary.visitedStopsCount || 0) + (summary.skippedStopsCount || 0));
  const total = summary.stopsCount || 0;
  const nextStop = summary.nextStopName || (completed < total ? `${AR_JOURNEY_STOP} ${completed + 1}` : null);
  const action = summary.status === 'planned' ? AR_START : summary.status === 'active' ? AR_CONTINUE : AR_VIEW;
  const canContinue = summary.status !== 'archived';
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
        <button type="button" className="pressable" disabled={!canContinue} onClick={onContinue}>{action}</button>
        <button type="button" className="pressable" disabled={canceling} onClick={onCancel}>{canceling ? AR_CANCELING : AR_CANCEL}</button>
      </div>
    </article>
  );
}

function journeyTitle(journey) {
  if (!journey) return AR_JOURNEYS;
  if (journey.journeyTitle) return journey.journeyTitle;
  if (journey.title) return journey.title;
  const firstStop = journey.orderedStops?.[0];
  if (firstStop?.name?.en) return `${firstStop.name.en} journey`;
  if (firstStop?.name?.ar) return firstStop.name.ar;
  if (journey.interests?.length) return `${journey.interests.join(', ')} journey`;
  return 'Journey';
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
    detail: localizedValue(stop.description, 'ar') || 'This stop matches your journey preferences.',
    state: completedIds.has(id) ? 'done' : index === (progress.currentStopIndex ?? 0) ? 'current' : 'next',
  };
}

function buildFallbackGeometry(stops) {
  const coordinates = stops
    .map(stop => stop.location?.coordinates)
    .filter(coordinates => Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every(Number.isFinite));
  return coordinates.length >= 2 ? { type: 'LineString', coordinates } : null;
}

function MapIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z" />
      <path d="M9 3v15M15 6v15" />
      <circle cx="12" cy="11" r="2.5" />
    </svg>
  );
}

function CheckIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
}
