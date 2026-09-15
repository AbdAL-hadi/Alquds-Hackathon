import { useState } from 'react';

const STORY_FULL = `Souq Al-Qattanin — the Cotton Merchants' Market — was built in 1336 under the Mamluk sultan Al-Nasir Muhammad.

At roughly 95 metres, it is one of the best-preserved covered markets in the Old City. The stonework overhead shifts from plain barrel vaulting to ornate cross-vaulting as you move east.

Today the stalls carry spices, textiles and household goods, but the old stone and morning light still make it worth slowing down for.`;

const SOURCES = ['UNESCO World Heritage', 'Islamic Arts Encyclopedia', 'Palestinian Heritage Foundation'];

export default function StopExperience({ onBack, onComplete, onSkip }) {
  const [expanded, setExpanded] = useState(false);
  const [listening, setListening] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [done, setDone] = useState(false);

  const story = expanded ? STORY_FULL : STORY_FULL.split('\n\n')[0];

  return (
    <section className="stop-screen" aria-labelledby="stop-title">
      <div className="stop-hero">
        <img src="https://images.unsplash.com/photo-1682100165815-45c96ce3b79d?w=800&h=600&fit=crop&crop=center&auto=format" alt="Stone arches in Souq Al-Qattanin" />
        <button type="button" className="stop-back pressable" onClick={onBack}>
          <BackIcon />
          Stop 2
        </button>
        <span className="stop-badge">02 of 05</span>
        <div className="stop-title">
          <h1 id="stop-title">Souq Al-Qattanin</h1>
          <p>Cotton Merchants' Market · Muslim Quarter</p>
        </div>
      </div>

      <div className="stop-body">
        <SectionLabel>Why you're here</SectionLabel>
        <p className="stop-copy">
          Selected because you chose <Tag>Palestinian culture</Tag>, <Tag>markets</Tag> and <Tag>architecture</Tag>.
        </p>

        <button type="button" className="audio-card pressable" onClick={() => setListening(!listening)}>
          <span className={listening ? 'audio-play audio-play--active' : 'audio-play'}>{listening ? <PauseIcon /> : <PlayIcon />}</span>
          <span>
            <strong>{listening ? 'Listening' : 'Listen'}</strong>
            <i><b style={{ width: listening ? '42%' : '0%' }} /></i>
          </span>
          <em>{listening ? '0:40' : '0:00'} / 1:35</em>
        </button>

        <SectionLabel>The story</SectionLabel>
        <p className="story-text">{story}</p>
        {!expanded && (
          <button type="button" className="read-more pressable" onClick={() => setExpanded(true)}>
            Read full story
          </button>
        )}

        <SectionLabel>Look around</SectionLabel>
        <article className="notice-card">
          <p>Something to notice</p>
          <h2>Can you spot the decorated stonework above the entrance?</h2>
          <span>The carved geometric border is Mamluk — every pattern here is deliberate.</span>
        </article>

        <SectionLabel>Sources</SectionLabel>
        <div className="source-list">
          {SOURCES.map((source, index) => (
            <p key={source}>
              <CheckIcon muted={index === 2} />
              <span>{source}<small>{index === 2 ? 'Community record' : 'Verified historical source'}</small></span>
            </p>
          ))}
        </div>

        <button type="button" className="access-toggle pressable" onClick={() => setAccessOpen(!accessOpen)} aria-expanded={accessOpen}>
          Accessibility at this stop
          <ChevronIcon open={accessOpen} />
        </button>
        {accessOpen && (
          <div className="access-list">
            <p><strong>Surface</strong><span>Cobblestone and packed earth</span></p>
            <p><strong>Seating</strong><span>Wall ledges available inside</span></p>
            <p><strong>Stairs</strong><span>None on main route</span></p>
            <p><strong>Wheelchair</strong><span>Partially accessible — narrow sections</span></p>
          </div>
        )}
      </div>

      <footer className="stop-footer">
        <button
          type="button"
          className={done ? 'builder-continue builder-continue--success pressable' : 'builder-continue builder-continue--final pressable'}
          onClick={() => {
            setDone(true);
            window.setTimeout(onComplete, 450);
          }}
        >
          <CheckIcon />
          {done ? 'Marked complete' : 'Mark stop complete'}
        </button>
        <button type="button" className="sheet-cancel pressable" onClick={onSkip}>Skip this stop</button>
      </footer>
    </section>
  );
}

function SectionLabel({ children }) {
  return <p className="stop-label">{children}</p>;
}

function Tag({ children }) {
  return <span className="inline-tag">{children}</span>;
}

function BackIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function PlayIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="#153b32" aria-hidden="true"><path d="M5 3l14 9-14 9V3z" /></svg>;
}

function PauseIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>;
}

function CheckIcon({ muted }) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" className={muted ? 'muted' : ''}><path d="M5 12l5 5L20 7" /></svg>;
}

function ChevronIcon({ open }) {
  return <svg className={open ? 'chevron chevron--open' : 'chevron'} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
}
