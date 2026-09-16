import { useEffect, useState } from 'react';
import RouteMap from './components/RouteMap.jsx';
import PlaceDetailsSheet from './components/PlaceDetailsSheet.jsx';
import { localizedValue } from './services/text.js';

const AR_ACTIVE_JOURNEY = '\u0627\u0644\u0631\u062d\u0644\u0629 \u0627\u0644\u0646\u0634\u0637\u0629';
const AR_OLD_CITY = '\u0627\u0644\u0628\u0644\u062f\u0629 \u0627\u0644\u0642\u062f\u064a\u0645\u0629';
const AR_CIRCUIT = '\u0627\u0644\u0645\u0633\u0627\u0631';
const AR_STOPS = '\u0645\u0648\u0627\u0642\u0641';
const AR_PLANNED = '\u0645\u062e\u0637\u0637';
const AR_ROUTE_STOPS = '\u0645\u0648\u0627\u0642\u0641 \u0627\u0644\u0645\u0633\u0627\u0631';
const AR_ACCESSIBLE_ONLY = '\u0645\u064a\u0633\u0651\u0631\u0629 \u0641\u0642\u0637';
const AR_LISTEN = '\u0627\u0633\u062a\u0645\u0627\u0639';
const AR_EMPTY = '\u0644\u0627 \u062a\u0648\u062c\u062f \u0645\u0648\u0627\u0642\u0641 \u0645\u062a\u0627\u062d\u0629 \u0644\u0647\u0630\u0647 \u0627\u0644\u0631\u062d\u0644\u0629 \u062d\u062a\u0649 \u0627\u0644\u0622\u0646.';
const AR_CONTINUE = '\u0645\u062a\u0627\u0628\u0639\u0629 \u0627\u0644\u0631\u062d\u0644\u0629';
const AR_PLAN_NEW = '\u062a\u062e\u0637\u064a\u0637 \u0631\u062d\u0644\u0629 \u0623\u062e\u0631\u0649';
const AR_JOURNEY_STOP = '\u0645\u0648\u0642\u0641 \u0641\u064a \u0627\u0644\u0631\u062d\u0644\u0629';
const AR_ESTIMATED = '\u062a\u0642\u062f\u064a\u0631\u064a';

export default function JourneyScreen({ journey, onContinue, onPlanNew, onNavigateToPlace }) {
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

  useEffect(() => {
    const currentStop = routeStops[progress.currentStopIndex];
    setExpanded(currentStop?.placeId ? String(currentStop.placeId) : null);
  }, [journey?.id, progress.currentStopIndex]);

  return (
    <section className="journey-tab" aria-labelledby="journey-title">
      <header className="journey-tab-header">
        <p className="stop-label">{AR_ACTIVE_JOURNEY}</p>
        <div>
          <h1 id="journey-title">{AR_OLD_CITY}<br />{AR_CIRCUIT}</h1>
          <button type="button" className="journey-menu pressable" aria-label="Journey options">...</button>
        </div>
        <p className="journey-progress-copy">
          <strong>{completed} / {routeStops.length} {AR_STOPS}</strong>
          <span>{duration} {AR_PLANNED} {'\u00b7'} {distance}</span>
        </p>
        <div className="journey-progress-bar" role="progressbar" aria-valuenow={completed} aria-valuemin="0" aria-valuemax={routeStops.length}>
          <i style={{ width: (routeStops.length ? (completed / routeStops.length) * 100 : 0) + '%' }} />
        </div>
      </header>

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
        {routeStops.length ? routeStops.map(stop => (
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
                <button type="button" className="pressable">{AR_LISTEN} {'\u00b7'} 1:32</button>
              </div>
            )}
          </article>
        )) : (
          <p className="journey-empty-state">{AR_EMPTY}</p>
        )}
      </div>

      <footer className="journey-tab-actions">
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={onContinue}>
          {AR_CONTINUE}
        </button>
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

function normalizeJourneyStop(stop, index, progress) {
  const id = String(stop.placeId);
  const completedIds = new Set([...(progress.visitedStops || []), ...(progress.skippedStops || [])].map(String));
  return {
    num: index + 1,
    placeId: id,
    name: localizedValue(stop.name, 'en') || stop.slug || AR_JOURNEY_STOP + ' ' + (index + 1),
    arabic: localizedValue(stop.name, 'ar') || stop.category || AR_JOURNEY_STOP,
    duration: String(stop.visitMinutesEstimate || 0) + ' min',
    detail: localizedValue(stop.description, 'ar') || '\u064a\u062a\u0648\u0627\u0641\u0642 \u0647\u0630\u0627 \u0627\u0644\u0645\u0648\u0642\u0641 \u0645\u0639 \u062a\u0641\u0636\u064a\u0644\u0627\u062a \u0631\u062d\u0644\u062a\u0643.',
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
