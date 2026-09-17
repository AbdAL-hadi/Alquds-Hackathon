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
      if (item === 'islamic' || item === 'christian' || item === 'jewish') return ['spirituality', 'history'];
      if (item === 'markets') return ['food', 'culture', 'walking'];
      if (item === 'crafts' || item === 'hidden' || item === 'famous') return ['culture', 'walking'];
      return [item];
    });
    onContinue?.({ interests: [...new Set(mapped)] });
  };

  return (
    <section className="builder-screen" aria-labelledby="builder-step-title">
      <header className="builder-header">
        <div className="builder-header__top">
          <button type="button" className="builder-back pressable" onClick={onBack} aria-label="Go back">
            <BackIcon />
            <span>Back</span>
          </button>
          <span className="builder-step-label">Step 2 of 5</span>
          <span className="builder-header__spacer" aria-hidden="true" />
        </div>
        <StepProgress current={2} total={5} />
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

          <div className="interest-list">
            <TextInterest label="Jewish Heritage" sub="Cardo, Hurva Synagogue, ancient quarter" selected={isSelected('jewish')} onToggle={() => toggle('jewish')}>
              <StarIcon />
            </TextInterest>
            <TextInterest label="Palestinian Culture" sub="Crafts, music, street life, local stories" selected={isSelected('culture')} onToggle={() => toggle('culture')}>
              <OliveIcon />
            </TextInterest>
            <TextInterest label="Architecture" sub="Arches, Mamluk facades, domed rooftops" selected={isSelected('architecture')} onToggle={() => toggle('architecture')}>
              <ArchIcon />
            </TextInterest>
          </div>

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

          <div className="interest-list">
            <TextInterest label="Food" sub="Hummus, street food, local eateries" selected={isSelected('food')} onToggle={() => toggle('food')}>
              <FoodIcon />
            </TextInterest>
            <TextInterest label="Photography" sub="Light, texture, doorways, human moments" selected={isSelected('photography')} onToggle={() => toggle('photography')}>
              <CameraIcon />
            </TextInterest>
            <TextInterest label="Hidden Gems" sub="Quiet corners, lesser-known courtyards" selected={isSelected('hidden')} onToggle={() => toggle('hidden')}>
              <GemIcon />
            </TextInterest>
            <TextInterest label="Famous Landmarks" sub="The sites every visitor comes to see" selected={isSelected('famous')} onToggle={() => toggle('famous')}>
              <LandmarkIcon />
            </TextInterest>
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

function TextInterest({ label, sub, selected, onToggle, children }) {
  return (
    <button
      type="button"
      className={selected ? 'text-interest text-interest--selected pressable' : 'text-interest pressable'}
      onClick={onToggle}
      aria-pressed={selected}
    >
      {selected && <span className="text-interest__accent" aria-hidden="true" />}
      <span className="text-interest__icon">{children}</span>
      <span className="text-interest__copy">
        <strong>{label}</strong>
        <small>{sub}</small>
      </span>
      {selected ? <CheckIcon /> : <span className="text-interest__radio" aria-hidden="true" />}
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

function StarIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" /></svg>;
}

function OliveIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22V12" /><path d="M12 12C12 12 7 9 7 5a5 5 0 0110 0c0 4-5 7-5 7z" /><path d="M12 12C12 12 17 9 17 5" /></svg>;
}

function ArchIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 21V11a9 9 0 0118 0v10" /><path d="M3 21h18" /><path d="M9 21v-6a3 3 0 016 0v6" /></svg>;
}

function CraftsIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" /></svg>;
}

function FoodIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8h1a4 4 0 010 8h-1" /><path d="M2 8h16v9a4 4 0 01-4 4H6a4 4 0 01-4-4V8z" /><line x1="6" y1="1" x2="6" y2="4" /><line x1="10" y1="1" x2="10" y2="4" /><line x1="14" y1="1" x2="14" y2="4" /></svg>;
}

function CameraIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" /><circle cx="12" cy="13" r="4" /></svg>;
}

function GemIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2" /><line x1="12" y1="22" x2="12" y2="15.5" /><polyline points="22 8.5 12 15.5 2 8.5" /></svg>;
}

function LandmarkIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="3" y1="22" x2="21" y2="22" /><line x1="6" y1="18" x2="6" y2="11" /><line x1="10" y1="18" x2="10" y2="11" /><line x1="14" y1="18" x2="14" y2="11" /><line x1="18" y1="18" x2="18" y2="11" /><polygon points="12 2 20 7 4 7" /></svg>;
}
