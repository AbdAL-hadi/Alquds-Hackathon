import { useState } from 'react';
import RouteMap from './components/RouteMap.jsx';

const STOPS = [
  ['01', 'Damascus Gate', 'باب العمود', '12 min', 'Completed', 'done'],
  ['02', 'Old City Market', 'سوق البلدة القديمة', '20 min', 'Completed', 'done'],
  ['03', 'Souq Al-Qattanin', 'سوق القطانين', '20 min', 'Current stop', 'current'],
  ['04', 'Haram al-Sharif Viewpoint', 'إطلالة الحرم الشريف', '25 min', '9 min walk · Moderate incline', 'next'],
  ['05', 'Via Dolorosa', 'طريق الآلام', '18 min', '7 min walk · Mostly level', 'next'],
];

export default function JourneyScreen({ journey, onContinue, onPlanNew }) {
  const [expanded, setExpanded] = useState('03');
  const completed = STOPS.filter((stop) => stop[5] === 'done').length;

  return (
    <section className="journey-tab" aria-labelledby="journey-title">
      <header className="journey-tab-header">
        <p className="stop-label">Active journey · Sep 12</p>
        <div>
          <h1 id="journey-title">Old City<br />Circuit</h1>
          <button type="button" className="journey-menu pressable" aria-label="Journey options">•••</button>
        </div>
        <p className="journey-progress-copy">
          <strong>{completed} of {STOPS.length} stops</strong>
          <span>1h 45m left · 2.1 km left</span>
        </p>
        <div className="journey-progress-bar" role="progressbar" aria-valuenow={completed} aria-valuemin="0" aria-valuemax={STOPS.length}>
          <i style={{ width: `${(completed / STOPS.length) * 100}%` }} />
        </div>
      </header>

      {journey ? (
        <RouteMap geometry={journey.geometry} stops={journey.orderedStops} progress={journey.progress} className="journey-real-map" />
      ) : (
        <StaticRouteMap />
      )}

      <div className="journey-route-head">
        <p className="stop-label">Route stops</p>
        <button type="button" className="pressable">Accessible only</button>
      </div>

      <div className="journey-timeline">
        {STOPS.map(([num, name, arabic, duration, detail, state]) => (
          <article key={num} className={`journey-stop journey-stop--${state}`}>
            <span>{state === 'done' ? <CheckIcon /> : num}</span>
            <button type="button" className="pressable" aria-expanded={expanded === num} onClick={() => setExpanded(expanded === num ? null : num)}>
              <div>
                <h2>{name}</h2>
                <p lang="ar">{arabic}</p>
              </div>
              <em>{duration}</em>
            </button>
            {expanded === num && (
              <div className="journey-stop-detail">
                <p>{detail}. A short cultural stop with audio context and accessibility notes.</p>
                <button type="button" className="pressable">Listen · 1:32</button>
              </div>
            )}
          </article>
        ))}
      </div>

      <footer className="journey-tab-actions">
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={onContinue}>
          Continue Journey
        </button>
        <button type="button" className="updated-secondary pressable" onClick={onPlanNew}>
          Plan another journey
        </button>
      </footer>
    </section>
  );
}

function StaticRouteMap() {
  const points = [[30, 155], [72, 128], [140, 98], [187, 76], [220, 88]];

  return (
    <div className="journey-route-map" aria-hidden="true">
      <svg width="100%" height="190" viewBox="0 0 280 190" preserveAspectRatio="xMidYMid slice">
        <rect width="280" height="190" fill="#e8dfcb" />
        <g stroke="#c9b89b" strokeWidth="5" fill="none" strokeLinecap="round">
          <path d="M0 50Q60 44 120 58T280 48" />
          <path d="M0 102Q55 95 120 108T280 100" />
          <path d="M58 0Q62 70 60 140T58 190" />
          <path d="M115 0Q120 70 118 140T116 190" />
          <path d="M172 0Q177 70 175 140T173 190" />
        </g>
        <polyline points={points.map(([x, y]) => `${x},${y}`).join(' ')} fill="none" stroke="#b88a44" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="6 4" />
        {points.map(([cx, cy], index) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r={index === 2 ? 12 : 7} fill={index < 2 ? '#153b32' : index === 2 ? '#153b32' : '#f7f4ed'} stroke={index >= 2 ? '#b88a44' : '#153b32'} strokeWidth="2" />
            {index === 2 && <circle cx={cx} cy={cy} r="4" fill="#b88a44" />}
          </g>
        ))}
      </svg>
      <span><b /> Done <b /> Here <b /> Ahead</span>
    </div>
  );
}

function CheckIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
}
