import { useEffect, useMemo, useRef, useState } from 'react';
import NearbyEssentialsSheet from './NearbyEssentialsSheet.jsx';
import RouteMap from './components/RouteMap.jsx';
import PlaceDetailsSheet from './components/PlaceDetailsSheet.jsx';
import LandmarkScanner from './LandmarkScanner.jsx';
import FairPriceScanner from './FairPriceScanner.jsx';
import VisionChoiceSheet from './VisionChoiceSheet.jsx';
import { distanceMeters, watchLocation } from './services/geolocation.js';
import { getWalkingDirections } from './services/routesApi.js';
import { localizedValue } from './services/text.js';

const CONDITIONS = [
  ['Slight incline', 'neutral'],
  ['No verified stairs on this segment', 'good'],
  ['Rest point nearby', 'good'],
  ['Accessibility info not verified', 'muted'],
];

const REASONS = ['I have less time', "I'm tired", 'Less walking', 'Skip this stop', 'I want food', 'I need a rest'];
const ARRIVAL_THRESHOLD_METERS = 50;
const ARRIVAL_MAX_ACCURACY_METERS = 60;
const ARRIVAL_STABLE_READINGS = 2;
const ROUTE_REFRESH_METERS = 35;
const ROUTE_REFRESH_MS = 30000;

export default function ActiveJourney({ journey, targetPlaceId, autoNavigate = false, actionError = '', processingStopId = null, onBack, onAdjust, onArrive, onSkip, onSharePhoto }) {
  const [navigating, setNavigating] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState(null);
  const [minutes, setMinutes] = useState(45);
  const [currentPosition, setCurrentPosition] = useState(null);
  const [locationError, setLocationError] = useState('');
  const [nextRoute, setNextRoute] = useState(null);
  const [routeError, setRouteError] = useState('');
  const [arriving, setArriving] = useState(false);
  const [arrivalStatus, setArrivalStatus] = useState('');
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [localTargetId, setLocalTargetId] = useState(null);
  const lastRouteRef = useRef({ position: null, time: 0, stopId: null });
  const stableArrivalRef = useRef({ stopId: null, count: 0 });
  const submittedArrivalRef = useRef(new Set());
  const arrivingRef = useRef(false);

  useEffect(() => {
    if (autoNavigate) setNavigating(true);
  }, [autoNavigate]);

  const progress = journey?.progress || { currentStopIndex: 0, visitedStops: [], skippedStops: [] };
  const stops = journey?.orderedStops || [];
  const requestedTargetIndex = stops.findIndex(stop => stop.placeId === (localTargetId || targetPlaceId));
  const targetIndex = requestedTargetIndex >= 0 ? requestedTargetIndex : progress.currentStopIndex;
  const nextStop = stops[targetIndex] || null;
  const afterStop = stops[targetIndex + 1] || null;
  const nextStopCoordinates = toCoordinateObject(nextStop?.location);
  const stopDistance = currentPosition && nextStopCoordinates ? distanceMeters(currentPosition, nextStopCoordinates) : null;
  const hasAccurateGps = currentPosition?.accuracyMeters == null || currentPosition.accuracyMeters <= ARRIVAL_MAX_ACCURACY_METERS;
  const isNearStop = Number.isFinite(stopDistance) && stopDistance <= ARRIVAL_THRESHOLD_METERS;
  const canAutoConfirmArrival = isNearStop && hasAccurateGps;
  const completedCount = new Set([...(progress.visitedStops || []), ...(progress.skippedStops || [])]).size;
  const totalStops = stops.length || 5;

  useEffect(() => {
    if (!navigating) return undefined;
    setLocationError('');
    return watchLocation(setCurrentPosition, error => setLocationError(error.message));
  }, [navigating]);

  useEffect(() => {
    setNextRoute(null);
    setRouteError('');
    setArrivalStatus('');
    lastRouteRef.current = { position: null, time: 0, stopId: nextStop?.placeId || null };
    stableArrivalRef.current = { stopId: nextStop?.placeId || null, count: 0 };
  }, [journey?.id, nextStop?.placeId]);

  useEffect(() => {
    if (!navigating || !currentPosition || !nextStopCoordinates) return undefined;
    const last = lastRouteRef.current;
    const moved = last.position ? distanceMeters(last.position, currentPosition) : Number.POSITIVE_INFINITY;
    const elapsed = Date.now() - last.time;
    const stopChanged = last.stopId !== nextStop?.placeId;
    if (!stopChanged && moved < ROUTE_REFRESH_METERS && elapsed < ROUTE_REFRESH_MS) return undefined;

    const controller = new AbortController();
    lastRouteRef.current = { position: currentPosition, time: Date.now(), stopId: nextStop?.placeId };
    getWalkingDirections({
      start: { longitude: currentPosition.longitude, latitude: currentPosition.latitude },
      end: nextStopCoordinates,
      waypoints: [],
    }, { signal: controller.signal })
      .then(response => {
        setNextRoute(response.data);
        setRouteError('');
      })
      .catch(error => {
        if (error.name !== 'AbortError') setRouteError(error.message || 'Live route unavailable; showing an estimated route.');
      });
    return () => controller.abort();
  }, [navigating, currentPosition, nextStop?.placeId, nextStopCoordinates?.longitude, nextStopCoordinates?.latitude]);

  const routeMinutes = nextRoute?.durationSeconds ? Math.max(1, Math.round(nextRoute.durationSeconds / 60)) : null;
  const routeDistance = nextRoute?.distanceMeters ? Math.round(nextRoute.distanceMeters) : null;
  const instructions = useMemo(() => nextRoute?.instructions?.slice(0, 6) || [], [nextRoute]);

  const confirmArrival = async (source = 'manual') => {
    if (arrivingRef.current) return;
    if (!journey?.id || !nextStop?.placeId) {
      onArrive?.();
      return;
    }
    const stopId = String(nextStop.placeId);
    if (submittedArrivalRef.current.has(stopId)) return;
    submittedArrivalRef.current.add(stopId);
    arrivingRef.current = true;
    setArriving(true);
    setArrivalStatus(source === 'auto' ? 'Arrival confirmed' : '');
    try {
      const updated = await onArrive?.(nextStop);
      if (!updated) submittedArrivalRef.current.delete(stopId);
    } catch {
      submittedArrivalRef.current.delete(stopId);
    } finally {
      arrivingRef.current = false;
      setArriving(false);
    }
  };

  const skipCurrentStop = async () => {
    if (arrivingRef.current || !nextStop?.placeId) return;
    arrivingRef.current = true;
    setArriving(true);
    try {
      await onSkip?.(nextStop);
    } finally {
      arrivingRef.current = false;
      setArriving(false);
    }
  };

  useEffect(() => {
    if (!navigating || !nextStop?.placeId || !currentPosition || arrivingRef.current) return;
    const stopId = String(nextStop.placeId);
    if (submittedArrivalRef.current.has(stopId)) return;
    if (!isNearStop) {
      stableArrivalRef.current = { stopId, count: 0 };
      setArrivalStatus('');
      return;
    }
    if (!hasAccurateGps) {
      stableArrivalRef.current = { stopId, count: 0 };
      setArrivalStatus('You are near this stop, but GPS accuracy is too poor to confirm automatically.');
      return;
    }
    const previous = stableArrivalRef.current.stopId === stopId ? stableArrivalRef.current.count : 0;
    const count = previous + 1;
    stableArrivalRef.current = { stopId, count };
    setArrivalStatus(count >= ARRIVAL_STABLE_READINGS ? 'Arrival confirmed' : 'You are near this stop');
    if (count >= ARRIVAL_STABLE_READINGS) void confirmArrival('auto');
  }, [navigating, currentPosition, nextStop?.placeId, isNearStop, hasAccurateGps]);

  return (
    <section className="active-journey-screen" aria-labelledby="active-title">
      <header className="active-header">
        <button type="button" className="icon-button pressable" onClick={onBack} aria-label="Back to overview">
          <BackIcon />
        </button>
        <h1 id="active-title">Your Journey</h1>
        <div className="active-header-actions">
          <button type="button" className="nearby-button pressable" onClick={() => setNearbyOpen(true)}>
            Nearby
          </button>
          <div className="active-progress" role="progressbar" aria-label={`Stop ${progress.currentStopIndex + 1} of ${totalStops}`} aria-valuenow={progress.currentStopIndex + 1} aria-valuemin="1" aria-valuemax={totalStops}>
            <span>Stop {Math.min(progress.currentStopIndex + 1, totalStops)} of {totalStops}</span>
            {Array.from({ length: totalStops }, (_, index) => <i key={index} className={index < completedCount ? 'done' : index === progress.currentStopIndex ? 'current' : ''} />)}
          </div>
        </div>
      </header>

      <RouteMap
        geometry={journey?.geometry}
        stops={stops}
        progress={progress}
        currentPosition={currentPosition}
        nextRoute={nextRoute}
        className="active-leaflet-map"
        onExplorePlace={setSelectedPlace}
      />

      <div className="active-card-wrap">
        <article className="active-card">
          <p className="active-kicker">Next stop</p>
          <h2>{localizedValue(nextStop?.name, 'en') || 'No current stop'}</h2>

          <div className="active-distance">
            <strong>{routeMinutes || nextStop?.travelFromPreviousMinutesEstimate || '—'}</strong><span>min</span><em /> <b>{routeDistance ? `${routeDistance} m` : stopDistance ? `${Math.round(stopDistance)} m` : 'Estimated'}</b>
          </div>
          {currentPosition?.accuracyMeters && <p className="location-note">GPS accuracy: {currentPosition.accuracyMeters} m.</p>}
          {locationError && <p className="location-note location-note--error">{locationError}</p>}
          {routeError && <p className="location-note location-note--warning">{routeError}</p>}
          {arrivalStatus && <p className="arrival-note">{arrivalStatus}</p>}
          {actionError && <p className="location-note location-note--error">{actionError}</p>}

          <div className="active-conditions">
            {CONDITIONS.map(([label, tone]) => (
              <p key={label} className={`condition condition--${tone}`}>
                <ConditionIcon tone={tone} />
                {label}
              </p>
            ))}
          </div>

          <button
            type="button"
            className="discovery-button pressable"
            onClick={() => {
              setScannerMode(null);
              setScannerOpen(true);
            }}
          >
            <VisionIcon />
            <span>Discover Jerusalem</span>
            <small>اكتشف ما حولك</small>
          </button>

          <button
            type="button"
            className={navigating ? 'navigate-button navigate-button--active pressable' : 'navigate-button pressable'}
            onClick={() => setNavigating(!navigating)}
          >
            <NavIcon />
            {navigating ? 'Stop Navigation' : 'Navigate'}
          </button>
          {navigating && (
            <button type="button" className="arrived-button pressable" onClick={confirmArrival} disabled={arriving}>
              {arriving ? 'Confirming...' : "I've arrived"}
            </button>
          )}
          {navigating && onSkip && (
            <button type="button" className="sheet-cancel pressable" onClick={skipCurrentStop} disabled={arriving || processingStopId === nextStop?.placeId}>
              Skip this stop
            </button>
          )}
        </article>

        {instructions.length > 0 && (
          <details className="instructions-card">
            <summary>Walking instructions</summary>
            <ol>
              {instructions.map(step => (
                <li key={`${step.segmentIndex}-${step.stepIndex}`}>
                  <span>{step.instruction}</span>
                  {step.distanceMeters ? <small>{Math.round(step.distanceMeters)} m</small> : null}
                </li>
              ))}
            </ol>
          </details>
        )}

        <article className="after-card">
          <span />
          <div>
            <p>After this</p>
            <h3>{afterStop ? localizedValue(afterStop.name, 'en') + ' - ' + afterStop.visitMinutesEstimate + ' min visit' : 'Final stop'}</h3>
          </div>
          <ChevronIcon />
        </article>

        <button type="button" className="adjust-link pressable" onClick={() => setAdjustOpen(true)}>
          Adjust Journey
        </button>
        {onSharePhoto && <button type="button" className="active-share-photo pressable" onClick={onSharePhoto}>Share a journey photo</button>}
      </div>

      {adjustOpen && (
        <div className="sheet-layer sheet-layer--app">
          <button className="sheet-backdrop" type="button" aria-label="Close adjust journey" onClick={() => setAdjustOpen(false)} />
          <section className="adjust-sheet" role="dialog" aria-modal="true" aria-label="Adjust your journey">
            <span className="sheet-handle" />
            <h2>Plans changed?</h2>
            <p>We can adapt the rest of your journey.</p>
            <div className="reason-list">
              {REASONS.map((reason, index) => (
                <button key={reason} type="button" className={index === 0 ? 'reason-row reason-row--active pressable' : 'reason-row pressable'}>
                  <span>{reason}</span>
                  <i />
                </button>
              ))}
            </div>
            <div className="time-stepper">
              <button type="button" onClick={() => setMinutes(Math.max(15, minutes - 15))}>-</button>
              <strong>{minutes} minutes</strong>
              <button type="button" onClick={() => setMinutes(Math.min(180, minutes + 15))}>+</button>
            </div>
            <button
              type="button"
              className="builder-continue builder-continue--final pressable"
              onClick={() => {
                setAdjustOpen(false);
                onAdjust?.();
              }}
            >
              Update My Journey
            </button>
            <button type="button" className="sheet-cancel pressable" onClick={() => setAdjustOpen(false)}>
              Keep current plan
            </button>
          </section>
        </div>
      )}

      {nearbyOpen && (
        <NearbyEssentialsSheet onClose={() => setNearbyOpen(false)} onAddStop={() => setNearbyOpen(false)} />
      )}
      <LandmarkScanner
        open={scannerOpen && scannerMode === 'heritage'}
        journey={journey}
        currentStop={nextStop}
        position={currentPosition}
        preferredLanguage={journey?.preferredLanguage || 'en'}
        onClose={() => {
          setScannerMode(null);
          setScannerOpen(false);
        }}
      />
      <VisionChoiceSheet
        open={scannerOpen && !scannerMode}
        onChooseHeritage={() => setScannerMode('heritage')}
        onChooseFairPrice={() => setScannerMode('fair-price')}
        onClose={() => setScannerOpen(false)}
      />
      <FairPriceScanner
        open={scannerOpen && scannerMode === 'fair-price'}
        preferredLanguage={journey?.preferredLanguage || 'en'}
        onBack={() => setScannerMode(null)}
        onClose={() => {
          setScannerMode(null);
          setScannerOpen(false);
        }}
      />
      {selectedPlace && (
        <PlaceDetailsSheet
          placeId={selectedPlace.placeId}
          initialPlace={selectedPlace}
          onClose={() => setSelectedPlace(null)}
          onNavigate={(place) => {
            setLocalTargetId(place.placeId);
            setSelectedPlace(null);
            setNavigating(true);
          }}
        />
      )}
    </section>
  );
}

function toCoordinateObject(point) {
  const coordinates = point?.coordinates;
  if (!Array.isArray(coordinates)) return null;
  return { longitude: coordinates[0], latitude: coordinates[1] };
}

function BackIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function VisionIcon() {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2" /><path d="M16 4h2a2 2 0 0 1 2 2v2" /><path d="M20 16v2a2 2 0 0 1-2 2h-2" /><path d="M8 20H6a2 2 0 0 1-2-2v-2" /><circle cx="12" cy="12" r="3" /><path d="M12 7v1" /><path d="M12 16v1" /><path d="M7 12h1" /><path d="M16 12h1" /></svg>;
}

function NavIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11" fill="currentColor" opacity=".35" /><polygon points="3 11 22 2 13 21 11 13 3 11" /></svg>;
}

function ChevronIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>;
}

function ConditionIcon({ tone }) {
  if (tone === 'good') {
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
  }
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>;
}
