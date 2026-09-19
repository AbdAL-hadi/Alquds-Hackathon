import { useState } from 'react';

const STATES = [
  ['No suitable journey', "No route safely fits all preferences. Adjust time or reduce stops.", 'Adjust journey'],
  ['Location not available', "Choose a starting point manually and we'll plan from there.", 'Choose start'],
  ['Connection is limited', 'Your loaded journey is still available. Some updates may wait.', 'Continue'],
  ["Audio isn't available", 'The full story is still available in text.', 'Read story'],
  ['Accessibility not verified', 'This segment may include uneven surfaces or narrow sections.', 'Continue anyway'],
];

export default function QudsStates({ onBack }) {
  const [dismissed, setDismissed] = useState('');

  return (
    <section className="states-screen" aria-labelledby="states-title">
      <header className="builder-header">
        <div className="builder-header__top">
          <button type="button" className="builder-back pressable" onClick={onBack}>‹ Back</button>
          <span className="builder-step-label">QudsPath</span>
          <span className="builder-header__spacer" />
        </div>
      </header>

      <div className="states-body">
        <p className="type-label">Recoverable states</p>
        <h1 id="states-title">Small problems, clear next steps.</h1>
        <p>Reusable mobile cards for cases where the journey cannot continue normally.</p>

        {STATES.map(([title, body, action]) => (
          <article className="state-card" key={title}>
            <span className="state-card__icon" aria-hidden="true">{dismissed === title ? '↺' : '!'}</span>
            <div>
              <h2>{title}</h2>
              <p>{dismissed === title ? 'Dismissed for preview.' : body}</p>
              <button
                type="button"
                className="pressable"
                onClick={() => setDismissed(dismissed === title ? '' : title)}
              >
                {dismissed === title ? 'Show again' : action}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
