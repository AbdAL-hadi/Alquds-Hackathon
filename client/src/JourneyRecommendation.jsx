import { useState } from 'react';

const STATS = [
  ['Duration', '2 hr 45 min', ClockIcon],
  ['Walking', '1.4 km', WalkIcon],
  ['Stops', '4 main stops', PinIcon],
  ['Rest', '2 opportunities', RestIcon],
];

const COMPARE_ROWS = [
  ['Duration', '2 hr 45 min', '3 hr', '2 hr'],
  ['Walking', '1.4 km', '2.1 km', '0.9 km'],
  ['Stops', '4', '5', '3'],
  ['Rest spots', '2', '1', '1'],
  ['Walking level', 'Low-Moderate', 'Moderate', 'Low'],
  ['Est. cost', 'Low', 'Low-Medium', 'Low'],
];

export default function JourneyRecommendation({ onBack, onChoose }) {
  const [compareOpen, setCompareOpen] = useState(false);

  return (
    <section className="recommendation-screen" aria-labelledby="recommendation-title">
      <header className="recommendation-top">
        <button type="button" className="builder-back pressable" onClick={onBack} aria-label="Go back">
          <BackIcon />
          <span>Back</span>
        </button>
      </header>

      <div className="recommendation-content">
        <div className="builder-title-block builder-title-block--compact">
          <h1 id="recommendation-title">Your Jerusalem journeys</h1>
          <p>Three ways to explore based on what matters to you.</p>
        </div>

        <article className="recommended-card">
          <span className="recommended-badge">
            <CompassIcon />
            Recommended for you
          </span>

          <h2>Sacred Jerusalem<br /><span>Comfort Route</span></h2>
          <div className="gold-rule" />

          <div className="recommended-stats">
            {STATS.map(([label, value, Icon]) => (
              <span key={label}>
                <Icon />
                <small>{label}</small>
                <strong>{value}</strong>
              </span>
            ))}
          </div>

          <div className="route-pills">
            <span><WalkIcon /> Walking: Low-Moderate</span>
            <span><CostIcon /> Estimated cost: Low</span>
          </div>

          <p className="access-warning">
            Some accessibility information is not verified.
          </p>

          <div className="why-card">
            <strong>Why it fits you</strong>
            <p>Focuses on Islamic heritage and history while reducing walking and prioritizing rest opportunities.</p>
          </div>

          <div className="route-tags">
            <span>Islamic Heritage</span>
            <span>Less Walking</span>
            <span>Rest Friendly</span>
          </div>

          <button type="button" className="choose-route pressable" onClick={onChoose}>
            Choose this journey
            <ForwardIcon />
          </button>
        </article>

        <div className="alternative-routes">
          <AlternativeRoute icon={<HistoryIcon />} name="More History" meta="3 hr - 5 stops - More walking" onChoose={onChoose} />
          <AlternativeRoute icon={<ShortIcon />} name="Shortest Route" meta="2 hr - 3 stops - Lowest walking" onChoose={onChoose} />
        </div>

        <button type="button" className="compare-button pressable" onClick={() => setCompareOpen(true)}>
          <ListIcon />
          Compare routes
        </button>
      </div>

      {compareOpen && (
        <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="Compare routes" onClick={() => setCompareOpen(false)}>
          <div className="sheet-panel" onClick={(event) => event.stopPropagation()}>
            <span className="sheet-handle" aria-hidden="true" />
            <h3>Compare routes</h3>
            <div className="compare-table-wrap">
              <table className="compare-table">
                <thead>
                  <tr>
                    <th />
                    <th>Comfort Route</th>
                    <th>More History</th>
                    <th>Shortest</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE_ROWS.map(([label, comfort, history, shortest]) => (
                    <tr key={label}>
                      <td>{label}</td>
                      <td>{comfort}</td>
                      <td>{history}</td>
                      <td>{shortest}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className="builder-continue pressable" onClick={() => setCompareOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </section>
  );
}

function AlternativeRoute({ icon, name, meta, onChoose }) {
  return (
    <button type="button" className="alternative-route pressable" onClick={onChoose}>
      <span className="alternative-route__icon" aria-hidden="true">{icon}</span>
      <span>
        <strong>{name}</strong>
        <small>{meta}</small>
      </span>
      <ChevronIcon />
    </button>
  );
}

function BackIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function ForwardIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function ChevronIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#B88A44" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg>;
}

function CompassIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" opacity=".45" /></svg>;
}

function ClockIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>;
}

function WalkIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="4" r="2" /><path d="M10 8l-2 5 2 2-1 5" /><path d="M14 8l2 4-2 3 1 5" /></svg>;
}

function PinIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>;
}

function RestIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M3 17l2-8h14l2 8H3z" /><path d="M5 9V6a2 2 0 012-2h10a2 2 0 012 2v3" /></svg>;
}

function CostIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><line x1="12" y1="1" x2="12" y2="23" /><path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" /></svg>;
}

function HistoryIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M3 3v5h5" /><path d="M3.05 13A9 9 0 106 5.3L3 8" /><polyline points="12 7 12 12 15 15" /></svg>;
}

function ShortIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14" /><path d="M12 5l7 7-7 7" /></svg>;
}

function ListIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>;
}
