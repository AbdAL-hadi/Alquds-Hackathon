import { useState } from 'react';

const STATS = [
  ['5', 'places discovered'],
  ['2.1 km', 'explored on foot'],
  ['3', 'stories listened to'],
  ['2 hr 36', 'in the city'],
];

const STAMPS = [
  ['Gateway', 'Damascus Gate', 'باب العمود'],
  ['Culture', 'Market Explorer', 'السوق'],
  ['Story', 'Heritage Story', 'التراث'],
];

export default function JourneyComplete({ onViewPassport, onExploreMore }) {
  const [saved, setSaved] = useState(false);

  return (
    <section className="complete-screen" aria-labelledby="complete-title">
      <CompletionMark />

      <div className="complete-title">
        <h1 id="complete-title">Journey complete</h1>
        <p>You experienced Jerusalem your way.</p>
      </div>

      <div className="gold-rule"><i /></div>

      <div className="complete-stats">
        {STATS.map(([value, label]) => (
          <p key={label}><span>{label}</span><strong>{value}</strong></p>
        ))}
      </div>

      <div className="gold-rule"><i /></div>

      <section className="passport-preview" aria-labelledby="passport-preview-title">
        <p className="stop-label" id="passport-preview-title">Your Jerusalem Passport</p>
        <span>Three stamps earned from today's journey.</span>
        <div className="stamp-row">
          {STAMPS.map(([category, name, arabic]) => (
            <article key={name} className="stamp-card">
              <small>{category}</small>
              <StampIcon />
              <h2>{name}</h2>
              <p lang="ar">{arabic}</p>
              <em>Sep 2026 · QudsPath</em>
            </article>
          ))}
        </div>
      </section>

      <footer className="complete-actions">
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={onViewPassport}>
          <PassportIcon />
          View My Passport
        </button>
        <button type="button" className="complete-secondary pressable" onClick={onExploreMore}>
          Explore another journey
        </button>
        <button type="button" className={saved ? 'save-summary save-summary--saved pressable' : 'save-summary pressable'} onClick={() => setSaved(true)}>
          {saved ? 'Journey saved' : 'Save journey summary'}
        </button>
      </footer>
    </section>
  );
}

function CompletionMark() {
  return (
    <div className="completion-mark" aria-hidden="true">
      <svg width="220" height="200" viewBox="0 0 220 200">
        <circle cx="110" cy="92" r="82" fill="none" stroke="rgba(184,138,68,.15)" />
        <circle cx="110" cy="92" r="75" fill="none" stroke="rgba(184,138,68,.08)" />
        <path d="M110 32Q68 55 70 78Q104 84 150 92Q104 118 110 138" fill="none" stroke="#b88a44" strokeWidth="2.4" strokeLinecap="round" />
        {[[110, 32], [70, 78], [150, 92], [110, 138]].map(([cx, cy], index) => (
          <g key={`${cx}-${cy}`}>
            <circle cx={cx} cy={cy} r="9" fill="rgba(71,119,95,.14)" stroke="#47775f" strokeWidth="1.5" />
            <circle cx={cx} cy={cy} r="4" fill={index === 0 ? '#b88a44' : '#47775f'} />
          </g>
        ))}
        <g transform="translate(110 92)" stroke="rgba(184,138,68,.25)" strokeWidth=".75">
          <path d="M0-22L6-6L22 0L6 6L0 22L-6 6L-22 0L-6-6Z" fill="none" />
          <circle r="4" fill="none" />
        </g>
      </svg>
    </div>
  );
}

function StampIcon() {
  return <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><path d="M3 21V11a9 9 0 0118 0v10" /><path d="M3 21h18" /><path d="M9 21v-6a3 3 0 016 0v6" /></svg>;
}

function PassportIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M19 3H5a2 2 0 00-2 2v16a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2z" /><circle cx="12" cy="10" r="3" /><path d="M8 17a5 5 0 018 0" /></svg>;
}
