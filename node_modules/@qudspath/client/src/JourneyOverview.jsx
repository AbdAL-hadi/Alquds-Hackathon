import { useState } from 'react';
import RouteMap from './components/RouteMap.jsx';
import PlaceDetailsSheet from './components/PlaceDetailsSheet.jsx';
import { localizedValue } from './services/text.js';

const ADJUST_OPTIONS = [
  'Make it shorter',
  'Less walking',
  'Add a rest stop',
  'More food stops',
  'More sacred sites',
  'Avoid stairs where possible',
];

export default function JourneyOverview({ journey, onBack, onAdjust, onRebuild, onStart, onNavigateToPlace }) {
  const [openStop, setOpenStop] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [selectedAdjustment, setSelectedAdjustment] = useState(ADJUST_OPTIONS[0]);
  const [extraMinutes, setExtraMinutes] = useState(30);
  const [rebuildState, setRebuildState] = useState('idle');
  const [rebuildError, setRebuildError] = useState('');
  const stops = Array.isArray(journey?.orderedStops) ? journey.orderedStops : [];
  const fallbackGeometry = journey?.fallbackGeometry || buildFallbackGeometry(stops);
  const totalDistance = journey?.distanceMeters ? `${(journey.distanceMeters / 1000).toFixed(1)} km` : 'Estimated';
  const totalDuration = journey?.estimatedTotalDurationMinutes ? `${journey.estimatedTotalDurationMinutes} min` : (stops.length ? 'Estimated' : 'Not available');
  const recommendationSource = journey?.recommendationSource === 'ai' ? 'Personalized by AI' : 'Personalized by planner';
  const aiUnavailable = (journey?.recommendationWarnings || []).some(warning => /AI unavailable/i.test(warning));
  const handleBack = () => {
    if (onBack) onBack();
    else window.history.back();
  };
  const handleRebuild = async () => {
    setRebuildState('loading');
    setRebuildError('');
    try {
      const rebuilt = await onRebuild?.();
      if (!rebuilt?.orderedStops?.length) throw new Error('Could not rebuild this route.');
      setRebuildState('success');
    } catch (error) {
      setRebuildState('error');
      setRebuildError(error.message || 'Could not rebuild this route.');
    }
  };

  if (adjustOpen) {
    return (
      <AdjustRouteScreen
        selectedAdjustment={selectedAdjustment}
        extraMinutes={extraMinutes}
        onBack={() => setAdjustOpen(false)}
        onSelectAdjustment={setSelectedAdjustment}
        onChangeExtraMinutes={setExtraMinutes}
        onSubmit={() => {
          setAdjustOpen(false);
          onAdjust?.({ reason: selectedAdjustment, extraMinutes });
        }}
      />
    );
  }
  return (
    <section className="overview-screen" aria-labelledby="overview-title">
      <header className="overview-topbar">
        <button type="button" className="overview-topbar__back pressable" onClick={handleBack} aria-label="Go back">
          <BackIcon />
          Back
        </button>
        <span>{journey?.dayLabel || 'Journey details'}</span>
      </header>
      <div className="overview-map-wrap">
        <RouteMap
          geometry={journey?.geometry}
          fallbackGeometry={fallbackGeometry}
          routeSource={journey?.routeSource}
          stops={stops}
          progress={journey?.progress}
          showLegend
          className="overview-leaflet"
          onExplorePlace={setSelectedPlace}
        />
        <article className="overview-title-card">
          <p>{journey?.dayLabel || 'Your route'}</p>
          <h1 id="overview-title">{journey?.journeyTitle || localizedValue(journey?.orderedStops?.[0]?.name, 'en') || 'Old City Journey'}</h1>
          <div className="overview-inline-stats">
            <span><ClockIcon />{totalDuration}</span>
            <span><WalkIcon />{totalDistance}</span>
            <span><PinIcon />{stops.length} stops</span>
          </div>
        </article>
      </div>

      <div className="overview-content">
        <div className="overview-summary">
          <SummaryItem icon={<WalkIcon />} label="Walking effort" value="Low-Moderate" />
          <SummaryItem icon={<RestIcon />} label="Rest opportunities" value="2 along route" />
          <SummaryItem icon={<CostIcon />} label="Estimated cost" value="Low" />
          <SummaryItem icon={<InfoIcon />} label="Accessibility" value="Partially verified" muted />
        </div>

        <p className="overview-access-note">
          Some accessibility information is not verified. We flag this clearly at each stop.
        </p>
        <p className="overview-access-note" role="status">{recommendationSource}</p>
        {aiUnavailable && <p className="overview-access-note" role="alert">AI unavailable - showing a reliable estimated route.</p>}

        <p className="overview-section-label">Journey timeline</p>
        <div className="timeline">
          {stops.length ? stops.map((stop, index) => (
            <TimelineStop
              key={stop.placeId || stop.num}
              stop={normalizeStop(stop, index)}
              isLast={index === stops.length - 1}
              isOpen={openStop === (stop.placeId || stop.num)}
              onToggle={() => setOpenStop(openStop === (stop.placeId || stop.num) ? null : (stop.placeId || stop.num))}
            />
          )) : <p className="overview-empty-state">No stops are available for this journey yet.</p>}
        </div>
      </div>

      <footer className="builder-footer overview-footer">
        {stops.length ? (
          <>
            <button type="button" className="builder-continue builder-continue--final pressable" onClick={onStart}>
              <PlayIcon />
              Start journey
            </button>
            <button type="button" className="overview-adjust pressable" onClick={() => setAdjustOpen(true)}>
              Adjust route
            </button>
          </>
        ) : (
          <>
            <p className="overview-rebuild-note" role="status">Your start location is outside the Jerusalem route area. Rebuild this route to plan it within Jerusalem.</p>
            {rebuildError && <p className="overview-rebuild-error" role="alert">{rebuildError}</p>}
            <button type="button" className="builder-continue builder-continue--final pressable" onClick={handleRebuild} disabled={rebuildState === 'loading'} aria-disabled={rebuildState === 'loading'}>
              {rebuildState === 'loading' ? 'Rebuilding route...' : 'Rebuild route'}
            </button>
            <button type="button" className="overview-adjust pressable" onClick={() => setAdjustOpen(true)}>
              Adjust route instead
            </button>
          </>
        )}
      </footer>
      {selectedPlace && (
        <PlaceDetailsSheet
          placeId={selectedPlace.placeId}
          initialPlace={selectedPlace}
          onClose={() => setSelectedPlace(null)}
          onNavigate={(place) => {
            setSelectedPlace(null);
            onNavigateToPlace?.(place);
          }}
        />
      )}
    </section>
  );
}

function AdjustRouteScreen({ selectedAdjustment, extraMinutes, onBack, onSelectAdjustment, onChangeExtraMinutes, onSubmit }) {
  return (
    <section className="adjust-route-screen" aria-labelledby="adjust-route-title">
      <header className="adjust-route-header">
        <button type="button" className="icon-button pressable" onClick={onBack} aria-label="Back to journey overview">
          <BackIcon />
        </button>
        <div>
          <p className="stop-label">Route settings</p>
          <h1 id="adjust-route-title">Adjust this route</h1>
        </div>
      </header>

      <main className="adjust-route-content">
        <p className="adjust-route-intro">We’ll keep the main idea and update the route around your new preference.</p>
        <div className="reason-list">
          {ADJUST_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              className={selectedAdjustment === option ? 'reason-row reason-row--active pressable' : 'reason-row pressable'}
              onClick={() => onSelectAdjustment(option)}
            >
              <span>{option}</span>
              <i />
            </button>
          ))}
        </div>
        <div className="adjust-route-card">
          <p>Extra time available</p>
          <div className="time-stepper">
            <button type="button" onClick={() => onChangeExtraMinutes(Math.max(15, extraMinutes - 15))}>-</button>
            <strong>{extraMinutes} minutes</strong>
            <button type="button" onClick={() => onChangeExtraMinutes(Math.min(180, extraMinutes + 15))}>+</button>
          </div>
        </div>
      </main>

      <footer className="builder-footer adjust-route-footer">
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={onSubmit}>
          Update route preview
        </button>
        <button type="button" className="overview-adjust pressable" onClick={onBack}>
          Keep current route
        </button>
      </footer>
    </section>
  );
}
function normalizeStop(stop, index) {
  if (stop.num) return stop;
  return {
    num: index + 1,
    name: localizedValue(stop.name, 'en') || stop.slug || 'Stop ' + (index + 1),
    sub: localizedValue(stop.name, 'ar') || stop.category || 'Journey stop',
    visitTime: String(stop.visitMinutesEstimate || 0) + ' min',
    why: localizedValue(stop.estimateNotes?.[0], 'ar') || stop.estimateNotes?.join(' ') || 'This stop matches your selected journey preferences.',
    walk: [`${stop.travelFromPreviousMinutesEstimate || 0} min walk`, 'Estimated segment', 'Live accessibility is not verified'],
  };
}

function SummaryItem({ icon, label, value, muted }) {
  return (
    <span className={muted ? 'overview-summary__item overview-summary__item--muted' : 'overview-summary__item'}>
      {icon}
      <small>{label}</small>
      <strong>{value}</strong>
    </span>
  );
}

function TimelineStop({ stop, isLast, isOpen, onToggle }) {
  return (
    <article className="timeline-stop">
      <div className="timeline-rail">
        <span>{String(stop.num).padStart(2, '0')}</span>
        {!isLast && <i aria-hidden="true" />}
      </div>
      <div className="timeline-stop__body">
        <div className="timeline-stop__heading">
          <h3>{stop.name}</h3>
          <span>{stop.visitTime}</span>
        </div>
        <p>{stop.sub}</p>
        <button type="button" className="why-toggle pressable" onClick={onToggle} aria-expanded={isOpen}>
          <InfoIcon />
          Why this stop?
          <ChevronIcon open={isOpen} />
        </button>
        {isOpen && <p className="why-text">{stop.why}</p>}
        {stop.walk && (
          <div className="walk-line">
            <span>{stop.walk[0]}</span>
            <span>{stop.walk[1]}</span>
            <em>{stop.walk[2]}</em>
          </div>
        )}
      </div>
    </article>
  );
}

function buildFallbackGeometry(stops) {
  const coordinates = stops
    .map(stop => stop.location?.coordinates)
    .filter(coordinates => Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every(Number.isFinite));
  return coordinates.length >= 2 ? { type: 'LineString', coordinates } : null;
}

function BackIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function ClockIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>;
}

function WalkIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="4" r="2" /><path d="M10 8l-2 5 2 2-1 5" /><path d="M14 8l2 4-2 3 1 5" /></svg>;
}

function PinIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>;
}

function RestIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 17l2-8h14l2 8H3z" /><path d="M5 9V6a2 2 0 012-2h10a2 2 0 012 2v3" /></svg>;
}

function CostIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" /></svg>;
}

function InfoIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>;
}

function ChevronIcon({ open }) {
  return <svg className={open ? 'chevron chevron--open' : 'chevron'} width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>;
}

function PlayIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><polygon points="5 3 19 12 5 21 5 3" fill="currentColor" opacity=".3" /><polygon points="5 3 19 12 5 21 5 3" /></svg>;
}
