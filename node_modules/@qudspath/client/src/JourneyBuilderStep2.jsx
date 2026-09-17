import { useState } from 'react';

const IMG_HISTORY = 'https://images.unsplash.com/photo-1677750844105-446e04b84dad?w=800&h=380&fit=crop&crop=center&auto=format';
const IMG_ISLAMIC = 'https://images.unsplash.com/photo-1529079875474-0a66a1f176d0?w=600&h=340&fit=crop&crop=center&auto=format';
const IMG_CHRISTIAN = 'https://images.unsplash.com/photo-1596444432842-723031d5d7bd?w=600&h=340&fit=crop&auto=format';
const IMG_MARKETS = 'https://images.unsplash.com/photo-1506972905718-359e73c4c49a?w=700&h=300&fit=crop&crop=center&auto=format';

export default function JourneyBuilderStep2({ onBack, onContinue, initialSelected = [] }) {
  const [selected, setSelected] = useState(initialSelected);
  const count = selected.length;
  const canContinue = count > 0;

  const toggle = (id) => {
    setSelected((items) => (items.includes(id) ? items.filter((item) => item !== id) : [...items, id]));
  };
  const isSelected = (id) => selected.includes(id);
  const continueWithInterests = () => {
    const mapped = selected.flatMap((item) => {
      if (item === 'islamic') return ['islamic', 'spirituality'];
      if (item === 'christian') return ['christian', 'spirituality', 'history'];
      if (item === 'markets') return ['markets', 'culture'];
      if (item === 'crafts') return ['crafts', 'culture'];
      return [item];
    });
    onContinue?.({ selectedInterestIds: selected, interests: [...new Set(mapped)] });
  };

  return (
    <section className="builder-screen" aria-labelledby="builder-step-title">
      <header className="builder-header">
        <div className="builder-header__top">
          <button type="button" className="builder-back pressable" onClick={onBack} aria-label="Go back">
            <BackIcon />
            <span>Back</span>
          </button>
          <span className="builder-step-label">Step 2 of 4</span>
          <span className="builder-header__spacer" aria-hidden="true" />
        </div>
        <StepProgress current={2} total={4} />
      </header>

      <div className="builder-content">
        <div className="builder-title-block builder-title-block--compact">
          <h1 id="builder-step-title">What would you love<br />to discover?</h1>
          <p>Choose as many as you like. Your journey will be shaped around them.</p>
        </div>

        <p className="interest-count">
          {count > 0 ? (
            <>
              <span className="gold-dot" aria-hidden="true" />
              <strong>{count} {count === 1 ? 'interest' : 'interests'} selected</strong>
              <span>You can change these later.</span>
            </>
          ) : (
            <span>You can change these later.</span>
          )}
        </p>

        <div className="interest-section">
          <p className="interest-section__title">Heritage & faith</p>
          <div className="interest-grid">
          <ImageInterest
            label="History"
            sub="Ancient gates, Ottoman layers, Roman roads"
            img={IMG_HISTORY}
            tall
            selected={isSelected('history')}
            onToggle={() => toggle('history')}
          />

          <div className="interest-grid__pair">
            <ImageInterest
              label="Islamic Heritage"
              img={IMG_ISLAMIC}
              selected={isSelected('islamic')}
              onToggle={() => toggle('islamic')}
            />
            <ImageInterest
              label="Christian Heritage"
              img={IMG_CHRISTIAN}
              selected={isSelected('christian')}
              onToggle={() => toggle('christian')}
            />
          </div>

          </div>
        </div>

        <div className="interest-section">
          <p className="interest-section__title">Markets & crafts</p>
          <div className="interest-grid interest-grid--compact">
            <div className="interest-grid__split">
            <ImageInterest
              label="Markets"
              img={IMG_MARKETS}
              selected={isSelected('markets')}
              onToggle={() => toggle('markets')}
            />
            <button
              type="button"
              className={isSelected('crafts') ? 'craft-interest craft-interest--selected pressable' : 'craft-interest pressable'}
              onClick={() => toggle('crafts')}
              aria-pressed={isSelected('crafts')}
            >
              {isSelected('crafts') && <CheckBadge />}
              <CraftsIcon />
              <span>Crafts</span>
            </button>
          </div>
        </div>
      </div>

      </div>

      <footer className="builder-footer">
        <button
          type="button"
          className="builder-continue pressable"
          onClick={canContinue ? continueWithInterests : undefined}
          aria-disabled={!canContinue}
        >
          Continue
          {canContinue && <ForwardIcon />}
        </button>
        {!canContinue && <p>Select at least one interest to continue</p>}
      </footer>
    </section>
  );
}

function ImageInterest({ label, sub, img, tall, selected, onToggle }) {
  return (
    <button
      type="button"
      className={selected ? 'image-interest image-interest--selected pressable' : 'image-interest pressable'}
      data-tall={tall || undefined}
      onClick={onToggle}
      aria-pressed={selected}
    >
      <img src={img} alt="" />
      <span className="image-interest__shade" />
      {selected && <CheckBadge />}
      <span className="image-interest__copy">
        <strong>{label}</strong>
        {sub && <small>{sub}</small>}
      </span>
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

function CheckBadge() {
  return (
    <span className="check-badge" aria-hidden="true">
      <CheckIcon />
    </span>
  );
}

function BackIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

function ForwardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}




function CraftsIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>;
}




