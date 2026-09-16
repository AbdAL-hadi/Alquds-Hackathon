import { useState } from 'react';
import { localizedValue } from './services/text.js';

const STORY_FULL = `This stop is part of your saved QudsPath journey.

Pause here, look around, and take in the details that made this place part of your route.

When you are ready, continue navigation to the next stop.`;

const SOURCES = ['QudsPath place data', 'Journey preferences', 'Local route context'];

export default function StopExperience({ stop, journey, onBack, onComplete, onSkip }) {
  const [expanded, setExpanded] = useState(false);
  const [listening, setListening] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [done, setDone] = useState(false);
  const stops = journey?.orderedStops || [];
  const foundIndex = stops.findIndex(item => String(item.placeId) === String(stop?.placeId));
  const stopIndex = foundIndex >= 0 ? foundIndex : 0;
  const currentStop = stop || stops[stopIndex] || null;
  const stopName = localizedValue(currentStop?.name, 'en') || currentStop?.slug || 'Journey stop';
  const stopSub = localizedValue(currentStop?.name, 'ar') || currentStop?.category || 'Journey stop';
  const stopNumber = stopIndex + 1;
  const totalStops = stops.length || 1;
  const story = expanded ? STORY_FULL : STORY_FULL.split('\n\n')[0];

  return (
    <section className="stop-screen" aria-labelledby="stop-title">
      <div className="stop-hero">
        <img src="https://images.unsplash.com/photo-1682100165815-45c96ce3b79d?w=800&h=600&fit=crop&crop=center&auto=format" alt="" />
        <button type="button" className="stop-back pressable" onClick={onBack}>
          <BackIcon />
          Stop {stopNumber}
        </button>
        <span className="stop-badge">{String(stopNumber).padStart(2, '0')} of {String(totalStops).padStart(2, '0')}</span>
        <div className="stop-title">
          <h1 id="stop-title">{stopName}</h1>
          <p>{stopSub}</p>
        </div>
      </div>

      <div className="stop-body">
        <SectionLabel>Why you're here</SectionLabel>
        <p className="stop-copy">
          Selected because it matches your saved journey preferences and route order.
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
          <h2>What detail here connects with the theme of your journey?</h2>
          <span>Use this moment before moving to the next stop.</span>
        </article>

        <SectionLabel>Sources</SectionLabel>
        <div className="source-list">
          {SOURCES.map((source, index) => (
            <p key={source}>
              <CheckIcon muted={index === 2} />
              <span>{source}<small>{index === 2 ? 'Contextual note' : 'Route source'}</small></span>
            </p>
          ))}
        </div>

        <button type="button" className="access-toggle pressable" onClick={() => setAccessOpen(!accessOpen)} aria-expanded={accessOpen}>
          Accessibility at this stop
          <ChevronIcon open={accessOpen} />
        </button>
        {accessOpen && (
          <div className="access-list">
            <p><strong>Surface</strong><span>Check conditions when you arrive</span></p>
            <p><strong>Seating</strong><span>Look for nearby rest points</span></p>
            <p><strong>Route</strong><span>Follow the current walking directions</span></p>
            <p><strong>Wheelchair</strong><span>Accessibility may vary by entrance</span></p>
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
          {done ? 'Ready for next stop' : 'Continue to next stop'}
        </button>
        <button type="button" className="sheet-cancel pressable" onClick={onSkip}>Back to navigation</button>
      </footer>
    </section>
  );
}

function SectionLabel({ children }) {
  return <p className="stop-label">{children}</p>;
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
