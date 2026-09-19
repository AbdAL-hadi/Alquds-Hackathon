import { useMemo, useState } from 'react';
import InteractiveMap from './components/InteractiveMap.jsx';
import { getCurrentLocation } from './services/geolocation.js';

const START_OPTIONS = [
  { id: 'location', label: 'Use my location', icon: LocationIcon },
  { id: 'damascus', label: 'Damascus Gate', icon: GateIcon, coordinates: { longitude: 35.22962, latitude: 31.78212 } },
  { id: 'jaffa', label: 'Jaffa Gate', icon: GateIcon, coordinates: { longitude: 35.22714, latitude: 31.77667 } },
  { id: 'manual', label: 'Choose on map', icon: MapPinIcon },
];

const FIXED_START_IDS = new Set(START_OPTIONS.filter(option => option.coordinates).map(option => option.id));

const DEST_OPTIONS = [
  { label: 'Damascus Gate', coordinates: { longitude: 35.22962, latitude: 31.78212 } },
  { label: 'Jaffa Gate', coordinates: { longitude: 35.22714, latitude: 31.77667 } },
  { label: 'Zion Gate', coordinates: { longitude: 35.22942, latitude: 31.77257 } },
  { label: "Lions' Gate", coordinates: { longitude: 35.23652, latitude: 31.78002 } },
  { label: 'Western Wall', coordinates: { longitude: 35.23449, latitude: 31.77672 } },
];

function startOptionFromLocation(location = '') {
  if (location === 'Damascus Gate') return 'damascus';
  if (location === 'Jaffa Gate') return 'jaffa';
  return null;
}

export default function JourneyBuilderStep1({ onBack, onContinue, initialData = {} }) {
  const [startOption, setStartOption] = useState(startOptionFromLocation(initialData.startLocation));
  const [startCoordinates, setStartCoordinates] = useState(initialData.startCoordinates || null);
  const [locationState, setLocationState] = useState({ status: 'idle', message: '', accuracyMeters: null });
  const [hasDestination, setHasDestination] = useState(false);
  const [destination, setDestination] = useState(null);
  const [destQuery, setDestQuery] = useState('');

  const selectedStart = START_OPTIONS.find(option => option.id === startOption);
  const selectedStartLabel = selectedStart?.coordinates ? selectedStart.label : null;
  const canContinue = Boolean(startOption && locationState.status !== 'loading'
    && (startOption !== 'manual' || startCoordinates)
    && (startOption !== 'location' || startCoordinates));
  const filteredDest = useMemo(() => {
    const query = destQuery.trim().toLowerCase();
    return DEST_OPTIONS.filter((item) => item.label !== selectedStartLabel && (!query || item.label.toLowerCase().includes(query)));
  }, [destQuery, selectedStartLabel]);

  const selectStart = async (option) => {
    setStartOption(option.id);
    if (FIXED_START_IDS.has(option.id) && destination === option.label) {
      setDestination(null);
      setDestQuery('');
    }
    setLocationState({ status: 'idle', message: '', accuracyMeters: null });
    if (option.coordinates) {
      setStartCoordinates(option.coordinates);
      return;
    }
    if (option.id === 'manual') {
      setStartCoordinates(null);
      return;
    }
    if (option.id === 'location') {
      setLocationState({ status: 'loading', message: 'Requesting your current location...', accuracyMeters: null });
      try {
        const position = await getCurrentLocation();
        setStartCoordinates({ longitude: position.longitude, latitude: position.latitude });
        setLocationState({
          status: position.accuracyMeters && position.accuracyMeters > 75 ? 'warning' : 'ready',
          message: position.accuracyMeters && position.accuracyMeters > 75 ? 'Location found, but GPS accuracy is low.' : 'Current location ready.',
          accuracyMeters: position.accuracyMeters,
        });
      } catch (error) {
        setStartCoordinates(null);
        setLocationState({ status: 'error', message: error.message || 'Location is not available.', accuracyMeters: null });
      }
    }
  };

  const continueWithSelection = () => {
    const destinationOption = DEST_OPTIONS.find(item => item.label === destination);
    onContinue?.({
      startLocation: selectedStart?.label || 'Selected map point',
      startCoordinates,
      destination: destinationOption || null,
      destinationCoordinates: destinationOption?.coordinates || null,
    });
  };

  return (
    <section className="builder-screen" aria-labelledby="builder-step-title">
      <header className="builder-header">
        <div className="builder-header__top">
          <button type="button" className="builder-back pressable" onClick={onBack} aria-label="Go back">
            <BackIcon />
            <span>Back</span>
          </button>
          <span className="builder-step-label">Step 1 of 4</span>
          <span className="builder-header__spacer" aria-hidden="true" />
        </div>
        <StepProgress current={1} total={4} />
      </header>

      <div className="builder-content">
        <div className="builder-title-block">
          <h1 id="builder-step-title">Where would you like<br />to start?</h1>
          <p>Choose a starting point and, if needed, a final destination.</p>
        </div>

        <div className="journey-location-card journey-location-card--start">
          <div className="journey-location-card__head">
            <span className="journey-location-card__step">01</span>
            <span>
              <strong>Starting point</strong>
              <small>Pick where your journey should begin</small>
            </span>
          </div>
          <div className="location-choice-grid" role="radiogroup" aria-label="Starting point">
            {START_OPTIONS.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={startOption === option.id ? 'location-choice location-choice--selected pressable' : 'location-choice pressable'}
                  onClick={() => selectStart(option)}
                  aria-pressed={startOption === option.id}
                >
                  <Icon active={startOption === option.id} />
                  <span>{option.label}</span>
                  {startOption === option.id && <CheckIcon />}
                </button>
              );
            })}
          </div>
          {locationState.message && (
            <p className={`location-note location-note--${locationState.status}`}>
              {locationState.message}
              {locationState.accuracyMeters ? ` Accuracy: ${locationState.accuracyMeters} m.` : ''}
            </p>
          )}
          {startOption === 'manual' && (
            <div className="manual-map-picker">
              <InteractiveMap
                selected={startCoordinates}
                onChoose={(coordinates) => {
                  setStartCoordinates(coordinates);
                  setLocationState({ status: 'ready', message: 'Map starting point selected.', accuracyMeters: null });
                }}
              />
              <p>{startCoordinates ? 'Starting point selected from the map.' : 'Tap the map to choose your starting point.'}</p>
            </div>
          )}
        </div>

        <div className="journey-location-card journey-location-card--destination">
          <div className="journey-location-card__head">
            <span className="journey-location-card__step">02</span>
            <span>
              <strong>Destination</strong>
              <small>Optional — leave flexible or choose a different endpoint</small>
            </span>
            <button
              type="button"
              className="destination-toggle destination-toggle--compact pressable"
              onClick={() => {
                setHasDestination((value) => !value);
                setDestination(null);
                setDestQuery('');
              }}
              aria-pressed={hasDestination}
              aria-label="Toggle destination picker"
            >
              <Toggle on={hasDestination} />
            </button>
          </div>

          {hasDestination && (
            <div className="destination-picker">
              <label className="destination-search">
                <SearchIcon />
                <input
                  type="search"
                  value={destQuery}
                  onChange={(event) => setDestQuery(event.target.value)}
                  placeholder="Search gates, quarters, sites..."
                  aria-label="Search for final destination"
                />
              </label>

              {filteredDest.length === 0 && (
                <p className="destination-empty">Choose a different destination from your starting point.</p>
              )}
              {filteredDest.map((item, index) => (
                <div key={item.label}>
                  <button
                    type="button"
                    className="destination-option pressable"
                    onClick={() => {
                      setDestination(item.label);
                      setDestQuery(item.label);
                    }}
                    aria-pressed={destination === item.label}
                  >
                    <span>{item.label}</span>
                    {destination === item.label && <CheckIcon />}
                  </button>
                  {index < filteredDest.length - 1 && <div className="destination-separator" />}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <footer className="builder-footer">
        <button
          type="button"
          className="builder-continue pressable"
          onClick={canContinue ? continueWithSelection : undefined}
          aria-disabled={!canContinue}
        >
          Continue
          {canContinue && <ForwardIcon />}
        </button>
        {!canContinue && (
          <p>Choose a starting point to continue</p>
        )}
      </footer>
    </section>
  );
}

function StepProgress({ current, total }) {
  return (
    <div
      className="step-progress"
      aria-label={`Step ${current} of ${total}`}
      role="progressbar"
      aria-valuenow={current}
      aria-valuemin={1}
      aria-valuemax={total}
    >
      {Array.from({ length: total }, (_, index) => {
        const step = index + 1;
        return (
          <span key={step} className="step-progress__unit">
            <span
              className={[
                'step-progress__dot',
                step < current ? 'step-progress__dot--done' : '',
                step === current ? 'step-progress__dot--current' : '',
              ].join(' ')}
            />
            {step < total && <span className={step < current ? 'step-progress__line step-progress__line--done' : 'step-progress__line'} />}
          </span>
        );
      })}
    </div>
  );
}

function OptionGroup({ children }) {
  return <div className="option-group">{children}</div>;
}

function OptionRow({ selected, onSelect, label, sub, icon }) {
  return (
    <button
      type="button"
      className={selected ? 'option-row option-row--selected pressable' : 'option-row pressable'}
      onClick={onSelect}
      aria-pressed={selected}
    >
      {selected && <span className="option-row__accent" aria-hidden="true" />}
      {icon || (
        <span className={selected ? 'option-radio option-radio--selected' : 'option-radio'} aria-hidden="true">
          {selected && <span />}
        </span>
      )}
      <span className="option-row__copy">
        <strong>{label}</strong>
        {sub && <small>{sub}</small>}
      </span>
      {selected && <CheckIcon />}
    </button>
  );
}

function Toggle({ on }) {
  return (
    <span className={on ? 'toggle toggle--on' : 'toggle'} aria-hidden="true">
      <span />
    </span>
  );
}

function BackIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function ForwardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B88A44" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#65706B" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.35-4.35" />
    </svg>
  );
}

function LocationIcon({ active }) {
  return (
    <svg className="option-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={active ? '#153B32' : '#65706B'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7" strokeDasharray="2 2" />
    </svg>
  );
}

function GateIcon({ active }) {
  return (
    <svg className="option-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={active ? '#153B32' : '#65706B'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21V9l9-6 9 6v12" />
      <path d="M9 21V13a3 3 0 016 0v8" />
    </svg>
  );
}

function MapPinIcon({ active }) {
  return (
    <svg className="option-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={active ? '#153B32' : '#65706B'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}
