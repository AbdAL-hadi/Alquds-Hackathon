import { useState } from 'react';

const WALK_OPTIONS = [
  { id: 'less', label: 'Less walking', sub: 'Short distances, slower pace', icon: WalkLessIcon },
  { id: 'moderate', label: 'Moderate walking', sub: 'Some walking between stops', icon: WalkModIcon },
  { id: 'enjoy', label: 'I enjoy walking', sub: 'Happy to cover more ground on foot', icon: WalkEnjoyIcon },
];

const PREF_OPTIONS = [
  { id: 'stairs', label: 'Avoid stairs where possible', sub: 'We route around steps when alternatives exist', icon: StairsIcon },
  { id: 'rest', label: 'Frequent rest opportunities', sub: 'Stops with seating or shaded areas nearby', icon: RestIcon },
  { id: 'older', label: 'Traveling with an older person', sub: 'Considers steadier terrain and pacing', icon: OlderIcon },
  { id: 'children', label: 'Traveling with children', sub: 'Family-friendly stops and shorter stretches', icon: ChildrenIcon },
  { id: 'wheelchair', label: 'Wheelchair or mobility considerations', sub: 'Surfaces, ramps, and accessible entry noted', icon: WheelchairIcon },
  { id: 'quiet', label: 'Prefer quieter routes', sub: 'Less crowded paths through the city', icon: QuietIcon },
  { id: 'none', label: 'No special requirements', sub: 'Any route works for us', icon: NoneIcon, exclusive: true },
];

export default function JourneyBuilderStep4({ onBack, onContinue }) {
  const [walkLevel, setWalkLevel] = useState('less');
  const [prefs, setPrefs] = useState(['stairs', 'rest', 'older']);
  const [infoOpen, setInfoOpen] = useState(false);

  const togglePref = (option) => {
    setPrefs((items) => {
      if (option.exclusive) return items.includes(option.id) ? [] : [option.id];
      const withoutNone = items.filter((item) => item !== 'none');
      return withoutNone.includes(option.id)
        ? withoutNone.filter((item) => item !== option.id)
        : [...withoutNone, option.id];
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
          <span className="builder-step-label">Step 4 of 5</span>
          <span className="builder-header__spacer" aria-hidden="true" />
        </div>
        <StepProgress current={4} total={5} />
      </header>

      <div className="builder-content">
        <div className="builder-title-block builder-title-block--compact">
          <h1 id="builder-step-title">Anything we should consider?</h1>
          <p>Tell us what would make the journey more comfortable for you or the people traveling with you.</p>
        </div>

        <h2 className="access-section-title">Walking comfort</h2>
        <div className="preference-list">
          {WALK_OPTIONS.map((item) => (
            <ChoiceRow
              key={item.id}
              label={item.label}
              sub={item.sub}
              selected={walkLevel === item.id}
              onSelect={() => setWalkLevel(item.id)}
              radio
            >
              <item.icon />
            </ChoiceRow>
          ))}
        </div>

        <h2 className="access-section-title">What else would be helpful?</h2>
        <div className="preference-list preference-list--spaced">
          {PREF_OPTIONS.map((item) => (
            <ChoiceRow
              key={item.id}
              label={item.label}
              sub={item.sub}
              selected={prefs.includes(item.id)}
              onSelect={() => togglePref(item)}
            >
              <item.icon />
            </ChoiceRow>
          ))}
        </div>

        <div className="access-note">
          <span className="access-note__icon" aria-hidden="true"><VerifiedIcon /></span>
          <p>We only mark accessibility conditions as confirmed when route information has been verified.</p>
          <button type="button" className="access-info-button pressable" onClick={() => setInfoOpen(true)}>
            <InfoIcon />
            How accessibility information works
          </button>
        </div>
      </div>

      <footer className="builder-footer">
        <button type="button" className="builder-continue pressable" onClick={onContinue}>
          Continue
          <ForwardIcon />
        </button>
      </footer>

      {infoOpen && (
        <div className="sheet-overlay" role="dialog" aria-modal="true" aria-label="How accessibility information works" onClick={() => setInfoOpen(false)}>
          <div className="sheet-panel" onClick={(event) => event.stopPropagation()}>
            <span className="sheet-handle" aria-hidden="true" />
            <h3>How accessibility information works</h3>
            <SheetItem icon={<VerifiedIcon />} title="Verified routes">
              Some stops have been checked for surface type, step count, and incline.
            </SheetItem>
            <SheetItem icon={<UnverifiedIcon />} title="Unverified stops">
              Where we do not have confirmed data, we show an unverified note clearly.
            </SheetItem>
            <SheetItem icon={<AlternativeIcon />} title="Alternative routes">
              When a stop has a known accessibility challenge, we suggest another path when one exists.
            </SheetItem>
            <button type="button" className="builder-continue pressable" onClick={() => setInfoOpen(false)}>Got it</button>
          </div>
        </div>
      )}
    </section>
  );
}

function ChoiceRow({ label, sub, selected, onSelect, radio, children }) {
  return (
    <button
      type="button"
      className={selected ? 'choice-row choice-row--selected pressable' : 'choice-row pressable'}
      onClick={onSelect}
      aria-pressed={selected}
    >
      {selected && <span className="choice-row__accent" aria-hidden="true" />}
      <span className="choice-row__icon">{children}</span>
      <span className="choice-row__copy">
        <strong>{label}</strong>
        <small>{sub}</small>
      </span>
      {radio ? (
        <span className={selected ? 'choice-row__radio choice-row__radio--selected' : 'choice-row__radio'} aria-hidden="true" />
      ) : selected ? (
        <span className="choice-row__box choice-row__box--selected" aria-hidden="true"><CheckIcon /></span>
      ) : (
        <span className="choice-row__box" aria-hidden="true" />
      )}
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

function SheetItem({ icon, title, children }) {
  return (
    <div className="sheet-item">
      <span className="sheet-item__icon" aria-hidden="true">{icon}</span>
      <span>
        <strong>{title}</strong>
        <small>{children}</small>
      </span>
    </div>
  );
}

function BackIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function ForwardIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7" /></svg>;
}

function CheckIcon() {
  return <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
}

function InfoIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>;
}

function WalkLessIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2" /><path d="M9 22l1-8-2-4h8l-2 4 1 8" /><path d="M7 13l-2 3" /><path d="M17 13l2 3" /></svg>;
}

function WalkModIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="4" r="2" /><path d="M10 8l-2 5 2 2-1 5" /><path d="M14 8l2 4-2 3 1 5" /><path d="M8 13l-3 2" /><path d="M16 13l3 2" /></svg>;
}

function WalkEnjoyIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="13" cy="4" r="2" /><path d="M10 8l-3 6 2 2-1 5" /><path d="M15 8l3 5-3 3 1 4" /><path d="M7 14l-3 1" /><path d="M17 13l3 1" /></svg>;
}

function StairsIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="4 20 4 16 8 16 8 12 12 12 12 8 16 8 16 4 20 4" /><line x1="20" y1="4" x2="20" y2="20" /><line x1="4" y1="20" x2="20" y2="20" /></svg>;
}

function RestIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 17l2-8h14l2 8H3z" /><path d="M5 9V6a2 2 0 012-2h10a2 2 0 012 2v3" /><line x1="3" y1="17" x2="21" y2="17" /></svg>;
}

function OlderIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2" /><path d="M12 7v6" /><path d="M9 22v-5l-1-4h8l-1 4v5" /><path d="M16 12l2 4" /></svg>;
}

function ChildrenIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="5" r="2" /><path d="M9 7v4l-2 5h6l-2-5V7" /><circle cx="16" cy="6" r="1.5" /><path d="M16 8v3l1.5 4h-3L16 11V8" /></svg>;
}

function WheelchairIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="4" r="2" /><path d="M10 8h4l1 6H9l1-6z" /><path d="M14 14l1 3a4 4 0 11-5 1" /><circle cx="14" cy="19" r="3" /></svg>;
}

function QuietIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M11 5L6 9H2v6h4l5 4V5z" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" /></svg>;
}

function NoneIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
}

function VerifiedIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>;
}

function UnverifiedIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>;
}

function AlternativeIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 014-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 01-4 4H3" /></svg>;
}
