import { useState } from 'react';

const COMPLETED = ['Damascus Gate', 'Old City Market'];
const REMAINING = [
  ['03', 'Souq Al-Qattanin', '20 min visit', '8 min walk · Slight incline'],
  ['04', 'Haram al-Sharif Viewpoint', '25 min visit', '9 min walk · Moderate incline'],
];

export default function JourneyUpdated({ onBack, onContinue }) {
  const [routeOpen, setRouteOpen] = useState(false);

  return (
    <section className="updated-screen" aria-labelledby="updated-title">
      <header className="updated-header">
        <button type="button" className="icon-button pressable" onClick={onBack} aria-label="Back">
          <BackIcon />
        </button>
      </header>

      <div className="updated-body">
        <div className="updated-title">
          <span><CheckIcon /></span>
          <div>
            <h1 id="updated-title">Your journey has been adjusted</h1>
            <p>We shortened the remaining journey while keeping your final destination reachable within your available time.</p>
          </div>
        </div>

        <div className="updated-compare">
          <StatCard label="Before" stops="3 stops" time="1 hr 25 min" walk="1.1 km" />
          <StatCard label="Now" stops="2 stops" time="43 min" walk="650 m" active />
        </div>

        <article className="removed-card">
          <MinusIcon />
          <div>
            <h2>Via Dolorosa removed</h2>
            <p>Removed to save approximately 18 minutes.</p>
          </div>
        </article>

        <div className="route-section">
          <p className="stop-label stop-label--done">Completed</p>
          {COMPLETED.map((name) => (
            <div key={name} className="updated-stop updated-stop--done">
              <span><CheckIcon /></span>
              <p>{name}<small>Completed</small></p>
            </div>
          ))}
        </div>

        <div className="route-section">
          <p className="stop-label">Still to come</p>
          {REMAINING.map(([num, name, detail, walk], index) => (
            <div key={name} className="updated-stop">
              <span>{num}</span>
              <p>{name}<small>{detail} · {walk}</small>{index === 0 && <b>Next</b>}</p>
            </div>
          ))}
        </div>
      </div>

      <footer className="updated-footer">
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={onContinue}>
          Continue Journey
        </button>
        <button type="button" className="updated-secondary pressable" onClick={() => setRouteOpen(true)}>
          See full updated route
        </button>
      </footer>

      {routeOpen && (
        <div className="sheet-layer">
          <button className="sheet-backdrop" type="button" aria-label="Close updated route" onClick={() => setRouteOpen(false)} />
          <section className="updated-sheet" role="dialog" aria-modal="true" aria-label="Full updated route">
            <span className="sheet-handle" />
            <h2>Full updated route</h2>
            <p>4 stops total · 43 min remaining · 650 m</p>
            {[...COMPLETED.map((name) => ['✓', name, 'Completed']), ...REMAINING.map(([num, name, detail]) => [num, name, detail])].map(([num, name, detail]) => (
              <div key={name} className="updated-sheet-row">
                <span>{num}</span>
                <p>{name}<small>{detail}</small></p>
              </div>
            ))}
            <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => setRouteOpen(false)}>
              Close
            </button>
          </section>
        </div>
      )}
    </section>
  );
}

function StatCard({ label, stops, time, walk, active }) {
  return (
    <article className={active ? 'updated-stat updated-stat--active' : 'updated-stat'}>
      <p>{label}</p>
      <strong>{stops}</strong>
      <span>{time}</span>
      <span>{walk}</span>
    </article>
  );
}

function BackIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function CheckIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
}

function MinusIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /></svg>;
}
