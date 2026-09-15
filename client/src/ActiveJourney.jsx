import { useState } from 'react';
import NearbyEssentialsSheet from './NearbyEssentialsSheet.jsx';

const CONDITIONS = [
  ['Slight incline', 'neutral'],
  ['No verified stairs on this segment', 'good'],
  ['Rest point nearby', 'good'],
  ['Accessibility info not verified', 'muted'],
];

const REASONS = ['I have less time', "I'm tired", 'Less walking', 'Skip this stop', 'I want food', 'I need a rest'];

export default function ActiveJourney({ onBack, onAdjust, onArrive }) {
  const [navigating, setNavigating] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const [minutes, setMinutes] = useState(45);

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
          <div className="active-progress" role="progressbar" aria-label="Stop 3 of 5" aria-valuenow="3" aria-valuemin="1" aria-valuemax="5">
            <span>Stop 3 of 5</span>
            {[1, 2, 3, 4, 5].map((step) => <i key={step} className={step < 3 ? 'done' : step === 3 ? 'current' : ''} />)}
          </div>
        </div>
      </header>

      <ActiveMap />

      <div className="active-card-wrap">
        <article className="active-card">
          <p className="active-kicker">Next stop</p>
          <h2>Souq Al-Qattanin</h2>

          <div className="active-distance">
            <strong>8</strong><span>min</span><em /> <b>550 m</b>
          </div>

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
            className={navigating ? 'navigate-button navigate-button--active pressable' : 'navigate-button pressable'}
            onClick={() => setNavigating(!navigating)}
          >
            <NavIcon />
            {navigating ? 'Stop Navigation' : 'Navigate'}
          </button>
          {navigating && (
            <button type="button" className="arrived-button pressable" onClick={onArrive}>
              I’ve arrived
            </button>
          )}
        </article>

        <article className="after-card">
          <span />
          <div>
            <p>After this</p>
            <h3>Haram al-Sharif Viewpoint · 25 min visit</h3>
          </div>
          <ChevronIcon />
        </article>

        <button type="button" className="adjust-link pressable" onClick={() => setAdjustOpen(true)}>
          Adjust Journey
        </button>
      </div>

      {adjustOpen && (
        <div className="sheet-layer">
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
              <button type="button" onClick={() => setMinutes(Math.max(15, minutes - 15))}>−</button>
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
    </section>
  );
}

function ActiveMap() {
  return (
    <div className="active-map" aria-hidden="true">
      <svg width="100%" height="232" viewBox="0 0 280 232" preserveAspectRatio="xMidYMid slice">
        <g stroke="#c9b89b" strokeWidth="5" fill="none" strokeLinecap="round">
          <path d="M0 40Q60 35 110 55Q165 75 220 55T280 48" />
          <path d="M0 90Q50 85 110 100Q168 115 230 98T280 92" />
          <path d="M0 148Q55 142 110 155Q165 168 230 152T280 148" />
          <path d="M55 0Q60 60 58 120T56 232" />
          <path d="M112 0Q116 60 114 120T112 232" />
          <path d="M168 0Q172 60 170 120T168 232" />
          <path d="M224 0Q228 60 226 120T224 232" />
        </g>
        <path d="M72 148Q100 115 148 88Q186 68 216 62" fill="none" stroke="rgba(184,138,68,.22)" strokeWidth="8" strokeLinecap="round" />
        <path d="M72 148Q100 115 148 88Q186 68 216 62" fill="none" stroke="#b88a44" strokeWidth="3.5" strokeLinecap="round" />
        <g>
          <circle cx="72" cy="148" r="14" fill="rgba(21,59,50,.12)" />
          <circle cx="72" cy="148" r="7" fill="#153b32" stroke="#fff" strokeWidth="2" />
          <circle cx="72" cy="148" r="3" fill="#b88a44" />
        </g>
        <g>
          <ellipse cx="216" cy="82" rx="8" ry="3" fill="rgba(13,41,36,.12)" />
          <path d="M216 40a12 12 0 110 0Q216 60 216 68" fill="#153b32" stroke="#b88a44" strokeWidth="1.5" />
          <text x="216" y="48" textAnchor="middle" dominantBaseline="middle" fontSize="9" fontWeight="800" fill="#b88a44">03</text>
        </g>
      </svg>
      <span>You are here</span>
    </div>
  );
}

function BackIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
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
