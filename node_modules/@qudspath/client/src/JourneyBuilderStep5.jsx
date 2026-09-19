import { useState } from 'react';

const DEPTHS = [
  { id: 'quick', label: 'Quick', sub: 'Short essentials in about 1-2 minutes.', mins: '~2 min' },
  { id: 'standard', label: 'Standard', sub: 'Story, history and useful context.', mins: '~5 min' },
  { id: 'deep', label: 'Deep Dive', sub: 'A richer historical and cultural experience.', mins: '~10 min' },
];

export default function JourneyBuilderStep5({ onBack, onContinue, error, loading = false }) {
  const [lang, setLang] = useState('english');
  const [depth, setDepth] = useState('standard');
  const [audioOn, setAudioOn] = useState(true);
  const [visualAccess, setVisualAccess] = useState(false);

  return (
    <section className="builder-screen" aria-labelledby="builder-step-title">
      <header className="builder-header">
        <div className="builder-header__top">
          <button type="button" className="builder-back pressable" onClick={onBack} aria-label="Go back">
            <BackIcon />
            <span>Back</span>
          </button>
          <span className="builder-step-label">Step 4 of 4</span>
          <span className="builder-header__spacer" aria-hidden="true" />
        </div>
        <StepProgress current={4} total={4} />
      </header>

      <div className="builder-content builder-content--final">
        <div className="builder-title-block">
          <h1 id="builder-step-title">How would you like Jerusalem to speak to you?</h1>
        </div>

        <h2 className="access-section-title">Language</h2>
        <div className="language-switch" role="radiogroup" aria-label="Language">
          <button
            type="button"
            className={lang === 'english' ? 'language-switch__item language-switch__item--active pressable' : 'language-switch__item pressable'}
            role="radio"
            aria-checked={lang === 'english'}
            onClick={() => setLang('english')}
          >
            EN
            <span>English</span>
          </button>
          <button
            type="button"
            className={lang === 'arabic' ? 'language-switch__item language-switch__item--active pressable' : 'language-switch__item pressable'}
            role="radio"
            aria-checked={lang === 'arabic'}
            onClick={() => setLang('arabic')}
          >
            AR
            <span lang="ar">العربية</span>
          </button>
        </div>

        <h2 className="access-section-title">Story depth</h2>
        <div className="depth-list">
          {DEPTHS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={depth === item.id ? 'depth-row depth-row--selected pressable' : 'depth-row pressable'}
              onClick={() => setDepth(item.id)}
              role="radio"
              aria-checked={depth === item.id}
            >
              {depth === item.id && <span className="choice-row__accent" aria-hidden="true" />}
              <span className="depth-row__copy">
                <span>
                  <strong>{item.label}</strong>
                  <em>{item.mins}</em>
                </span>
                <small>{item.sub}</small>
              </span>
              <span className={depth === item.id ? 'choice-row__radio choice-row__radio--selected' : 'choice-row__radio'} aria-hidden="true" />
            </button>
          ))}
        </div>

        <h2 className="access-section-title">Guidance style</h2>
        <div className={audioOn ? 'audio-card audio-card--active' : 'audio-card'}>
          <button
            type="button"
            className="audio-card__main pressable"
            onClick={() => setAudioOn((value) => !value)}
            aria-pressed={audioOn}
          >
            <span className="audio-card__icon" aria-hidden="true">
              {audioOn ? <HeadphonesOnIcon /> : <HeadphonesOffIcon />}
            </span>
            <span className="audio-card__copy">
              <strong>Prefer audio guidance</strong>
              <small>Listen while exploring instead of constantly looking at your screen.</small>
            </span>
            <Toggle on={audioOn} large />
          </button>

          {audioOn && (
            <div className="audio-features">
              <span><WaveIcon />Narrated stops</span>
              <span><MapPinAudioIcon />Turn guidance</span>
              <span><MusicIcon />Ambient cues</span>
            </div>
          )}
        </div>

        <button
          type="button"
          className="visual-access-toggle pressable"
          onClick={() => setVisualAccess((value) => !value)}
          aria-pressed={visualAccess}
        >
          <span>
            <strong>Show visual accessibility content</strong>
            <small>When available at specific stops</small>
          </span>
          <Toggle on={visualAccess} />
        </button>
      </div>

      <footer className="builder-footer">
        <button type="button" className="builder-continue builder-continue--final pressable" onClick={onContinue} disabled={loading} aria-busy={loading}>
          <CompassIcon />
          {loading ? 'Generating your journey...' : 'Build My Journey'}
        </button>
        {error && <p className="form-error">{error}</p>}
        <p>We'll build a route shaped around everything you've told us.</p>
      </footer>
    </section>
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

function Toggle({ on, large }) {
  return (
    <span className={[large ? 'toggle toggle--large' : 'toggle', on ? 'toggle--on' : ''].join(' ')} aria-hidden="true">
      <span />
    </span>
  );
}

function BackIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function HeadphonesOnIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0118 0v6" /><path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z" /></svg>;
}

function HeadphonesOffIcon() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0118 0v6" /><path d="M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3z" strokeDasharray="4 2" /><path d="M3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z" strokeDasharray="4 2" /></svg>;
}

function WaveIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12c2-4 4 4 6 0s4-8 6 0 4 4 6 0" /></svg>;
}

function MapPinAudioIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>;
}

function MusicIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>;
}

function CompassIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" /></svg>;
}
