import { useState } from 'react';

const STYLES = [
  { id: 'relaxed', label: 'Relaxed', sub: 'Fewer stops, more time to enjoy each place.', icon: RelaxedIcon },
  { id: 'balanced', label: 'Balanced', sub: 'A comfortable mix of exploring and resting.', icon: BalancedIcon },
  { id: 'see-more', label: 'See More', sub: 'More stops and a faster pace.', icon: SeeMoreIcon },
];

const BUDGETS = [
  { id: 'free', label: 'Free / Very Low', sub: 'Public sites, open courtyards' },
  { id: '$', label: '$', sub: 'Entry fees under ~$10' },
  { id: '$$', label: '$$', sub: 'Guided visits, museums, cafes' },
  { id: 'flexible', label: 'Flexible', sub: 'Any experience is fine' },
];

export default function JourneyBuilderStep3({ onBack, onContinue }) {
  const [style, setStyle] = useState('balanced');
  const [budget, setBudget] = useState(null);
  const [freeOnly, setFreeOnly] = useState(false);
  const canContinue = Boolean(budget);

  return (
    <section className="builder-screen" aria-labelledby="builder-step-title">
      <header className="builder-header">
        <div className="builder-header__top">
          <button type="button" className="builder-back pressable" onClick={onBack} aria-label="Go back">
            <BackIcon />
            <span>Back</span>
          </button>
          <span className="builder-step-label">Step 3 of 5</span>
          <span className="builder-header__spacer" aria-hidden="true" />
        </div>
        <StepProgress current={3} total={5} />
      </header>

      <div className="builder-content">
        <h1 id="builder-step-title" className="preference-heading">How do you like to explore?</h1>
        <div className="preference-list">
          {STYLES.map((item) => (
            <ChoiceRow
              key={item.id}
              label={item.label}
              sub={item.sub}
              selected={style === item.id}
              onSelect={() => setStyle(item.id)}
            >
              <item.icon />
            </ChoiceRow>
          ))}
        </div>

        <h2 className="preference-heading">What feels comfortable for your budget?</h2>
        <div className="preference-list preference-list--spaced">
          {BUDGETS.map((item) => (
            <ChoiceRow
              key={item.id}
              label={item.label}
              sub={item.sub}
              selected={budget === item.id}
              onSelect={() => setBudget(item.id)}
            />
          ))}
        </div>

        <button
          type="button"
          className="free-toggle pressable"
          onClick={() => setFreeOnly((value) => !value)}
          aria-pressed={freeOnly}
        >
          <span>Prioritize free experiences</span>
          <Toggle on={freeOnly} />
        </button>

        <p className="preference-note">
          We use this only to avoid suggesting experiences outside your preference.
        </p>
      </div>

      <footer className="builder-footer">
        <button
          type="button"
          className="builder-continue pressable"
          onClick={canContinue ? onContinue : undefined}
          aria-disabled={!canContinue}
        >
          Continue
          {canContinue && <ForwardIcon />}
        </button>
        {!canContinue && <p>Choose a budget preference to continue</p>}
      </footer>
    </section>
  );
}

function ChoiceRow({ label, sub, selected, onSelect, children }) {
  return (
    <button
      type="button"
      className={selected ? 'choice-row choice-row--selected pressable' : 'choice-row pressable'}
      onClick={onSelect}
      aria-pressed={selected}
    >
      {selected && <span className="choice-row__accent" aria-hidden="true" />}
      {children && <span className="choice-row__icon">{children}</span>}
      <span className="choice-row__copy">
        <strong>{label}</strong>
        <small>{sub}</small>
      </span>
      {selected ? <CheckIcon /> : <span className="choice-row__radio" aria-hidden="true" />}
    </button>
  );
}

function StepProgress({ current, total }) {
  return (
    <div className="step-progress" aria-label={`Step ${current} of ${total}`} role="progressbar" aria-valuenow={current} aria-valuemin={1} aria-valuemax={total}>
      {Array.from({ length: total }, (_, index) => {
        const step = index + 1;
        return (
          <span key={step} className="step-progress__unit">
            <span className={['step-progress__dot', step < current ? 'step-progress__dot--done' : '', step === current ? 'step-progress__dot--current' : ''].join(' ')} />
            {step < total && <span className={step < current ? 'step-progress__line step-progress__line--done' : 'step-progress__line'} />}
          </span>
        );
      })}
    </div>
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
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function ForwardIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function CheckIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#B88A44" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
}

function RelaxedIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" /></svg>;
}

function BalancedIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="12" y1="2" x2="12" y2="6" /><path d="M5 9l7-7 7 7" /><path d="M3 17l4-4 4 4 4-4 4 4" /><line x1="3" y1="21" x2="21" y2="21" /></svg>;
}

function SeeMoreIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="13 17 18 12 13 7" /><polyline points="6 17 11 12 6 7" /></svg>;
}
