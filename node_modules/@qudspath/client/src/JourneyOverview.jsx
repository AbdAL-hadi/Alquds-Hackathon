import { useState } from 'react';
import RouteMap from './components/RouteMap.jsx';
import PlaceDetailsSheet from './components/PlaceDetailsSheet.jsx';
import { localizedValue } from './services/text.js';

const STOPS = [
  {
    num: 1,
    name: 'Damascus Gate',
    sub: 'Northern entrance - Ottoman-era walls',
    visitTime: '12 min',
    why: 'One of the most dramatic entrances to the Old City. Built in 1542, it opens directly onto the busy Arab market street.',
    walk: ['7 min walk', 'Mostly level', 'Rest seating nearby'],
  },
  {
    num: 2,
    name: 'Old City Market',
    sub: 'Khan el-Zeit - Al-Wad Street',
    visitTime: '20 min',
    why: 'The covered market connects the main quarters on foot. Early morning light through the stone arches is worth pausing for.',
    walk: ['5 min walk', 'Slight incline', 'Some uneven stones'],
  },
  {
    num: 3,
    name: 'Souq Al-Qattanin',
    sub: 'Muslim Quarter - Cotton Merchants Market',
    visitTime: '20 min',
    why: 'A covered Mamluk-era market with one of the Old City’s most memorable stone entrances.',
    walk: ['8 min walk', 'Slight incline', 'Rest point nearby'],
  },
  {
    num: 4,
    name: 'Haram al-Sharif Viewpoint',
    sub: 'Noble Sanctuary - elevated terrace',
    visitTime: '25 min',
    why: 'This viewpoint offers a clear view of the Dome of the Rock and Al-Aqsa Mosque without requiring a long route.',
    walk: ['9 min walk', 'Moderate incline', 'Alternative flat route available'],
  },
  {
    num: 5,
    name: 'Via Dolorosa',
    sub: 'Stations I-V - Christian Quarter',
    visitTime: '18 min',
    why: 'A short walk through the first stations is meditative regardless of faith: narrow lanes, sound, and light make it distinct.',
  },
];

const ADJUST_OPTIONS = [
  'Make it shorter',
  'Less walking',
  'Add a rest stop',
  'More food stops',
  'More sacred sites',
  'Avoid stairs where possible',
];

export default function JourneyOverview({ journey, onBack, onAdjust, onStart, onNavigateToPlace }) {
  const [openStop, setOpenStop] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [selectedAdjustment, setSelectedAdjustment] = useState(ADJUST_OPTIONS[0]);
  const [extraMinutes, setExtraMinutes] = useState(30);
  const stops = journey?.orderedStops?.length ? journey.orderedStops : STOPS.map((stop) => ({
    placeId: String(stop.num),
    slug: stop.name,
    name: { en: stop.name },
    visitMinutesEstimate: Number.parseInt(stop.visitTime, 10) || 0,
  }));
  const totalDistance = journey?.distanceMeters ? `${(journey.distanceMeters / 1000).toFixed(1)} km` : 'Estimated';
  const totalDuration = journey?.estimatedTotalDurationMinutes ? `${journey.estimatedTotalDurationMinutes} min` : '2 hr 45 min';

  return (
    <section className="overview-screen" aria-labelledby="overview-title">
      <div className="overview-map-wrap">
        <button type="button" className="overview-back pressable" onClick={onBack}>
          <BackIcon />
          Routes
        </button>
        {journey ? <RouteMap geometry={journey.geometry} stops={journey.orderedStops} progress={journey.progress} className="overview-leaflet" onExplorePlace={setSelectedPlace} /> : <JerusalemMap />}
        <article className="overview-title-card">
          <p>Your route</p>
          <h1 id="overview-title">{localizedValue(journey?.orderedStops?.[0]?.name, 'en') || 'Old City'}<br /><span>Circuit</span></h1>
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

        <p className="overview-section-label">Journey timeline</p>
        <div className="timeline">
          {stops.map((stop, index) => (
            <TimelineStop
              key={stop.placeId || stop.num}
              stop={normalizeStop(stop, index)}
              isLast={index === stops.length - 1}
              isOpen={openStop === (stop.placeId || stop.num)}
              onToggle={() => setOpenStop(openStop === (stop.placeId || stop.num) ? null : (stop.placeId || stop.num))}
            />
          ))}
        </div>
      </div>

      <footer className="builder-footer overview-footer">
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={onStart}>
          <PlayIcon />
          Start Journey
        </button>
        <button type="button" className="overview-adjust pressable" onClick={() => setAdjustOpen(true)}>
          Adjust route
        </button>
      </footer>
      {adjustOpen && (
        <div className="sheet-layer">
          <button className="sheet-backdrop" type="button" aria-label="Close route adjustments" onClick={() => setAdjustOpen(false)} />
          <section className="adjust-sheet" role="dialog" aria-modal="true" aria-label="Adjust your route">
            <span className="sheet-handle" />
            <h2>Adjust this route</h2>
            <p>We’ll keep the main idea and update the route around your new preference.</p>
            <div className="reason-list">
              {ADJUST_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className={selectedAdjustment === option ? 'reason-row reason-row--active pressable' : 'reason-row pressable'}
                  onClick={() => setSelectedAdjustment(option)}
                >
                  <span>{option}</span>
                  <i />
                </button>
              ))}
            </div>
            <div className="time-stepper">
              <button type="button" onClick={() => setExtraMinutes(Math.max(15, extraMinutes - 15))}>-</button>
              <strong>{extraMinutes} minutes</strong>
              <button type="button" onClick={() => setExtraMinutes(Math.min(180, extraMinutes + 15))}>+</button>
            </div>
            <button
              type="button"
              className="builder-continue builder-continue--final pressable"
              onClick={() => {
                setAdjustOpen(false);
                onAdjust?.({ reason: selectedAdjustment, extraMinutes });
              }}
            >
              Update route preview
            </button>
            <button type="button" className="sheet-cancel pressable" onClick={() => setAdjustOpen(false)}>
              Keep current route
            </button>
          </section>
        </div>
      )}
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

function JerusalemMap() {
  return (
    <div className="overview-map" aria-hidden="true">
      <svg width="100%" height="210" viewBox="0 0 280 210" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="overview-grid" width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M18 0 L0 0 0 18" fill="none" stroke="rgba(184,138,68,.09)" strokeWidth=".5" />
          </pattern>
        </defs>
        <rect width="280" height="210" fill="url(#overview-grid)" />
        <g stroke="#c8b99a" strokeWidth="4" fill="none" strokeLinecap="round">
          <path d="M0 52 Q44 48 88 52 Q140 58 200 44" />
          <path d="M0 95 Q60 88 118 95 Q170 100 280 90" />
          <path d="M20 140 Q75 132 130 162 Q175 185 260 178" />
          <path d="M60 10 Q72 55 68 100 Q64 145 72 200" />
          <path d="M140 5 Q148 60 142 118 Q136 165 142 205" />
          <path d="M210 15 Q218 65 214 120 Q208 165 215 205" />
        </g>
        <path d="M88 52 Q79 73 118 95 Q163 106 160 118 Q121 140 130 162" fill="none" stroke="#b88a44" strokeWidth="2.5" strokeLinecap="round" />
        {[[88, 52], [118, 95], [156, 104], [160, 128], [130, 162]].map(([cx, cy], index) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="11" fill="#153b32" stroke="#b88a44" strokeWidth="1.5" />
            <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize="8" fontWeight="800" fill="#b88a44">
              {String(index + 1).padStart(2, '0')}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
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
