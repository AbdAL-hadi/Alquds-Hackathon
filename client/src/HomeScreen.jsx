import { useState } from 'react';

const HERO_IMG = 'https://images.unsplash.com/photo-1565486514269-c07271f0a794?w=900&h=820&fit=crop&crop=center&auto=format';
const ALLEY_IMG = 'https://images.unsplash.com/photo-1677750843869-12b7e2b31953?w=600&h=700&fit=crop&auto=format';
const STEPS_IMG = 'https://images.unsplash.com/photo-1677750843843-572ae4bc1456?w=600&h=600&fit=crop&auto=format';
const STONE_IMG = 'https://images.unsplash.com/photo-1682100165815-45c96ce3b79d?w=600&h=600&fit=crop&crop=top&auto=format';
const MARKET_IMG = 'https://images.unsplash.com/photo-1506972905718-359e73c4c49a?w=600&h=500&fit=crop&crop=center&auto=format';
const DOME_IMG = 'https://images.unsplash.com/photo-1529079875474-0a66a1f176d0?w=600&h=600&fit=crop&crop=bottom&auto=format';

const themes = [
  ['Sacred Sites', 24],
  ['Markets', 18],
  ['History', 31],
  ['Food & Craft', 12],
];

const journeys = [
  { title: 'Old City Circuit', arabic: 'دورة البلد القديم', meta: '4 quarters · 3.2 km', duration: '3–4 hrs', img: STONE_IMG, stops: 5 },
  { title: 'Sufi Pathways', arabic: 'مسالك صوفية', meta: 'Muslim Quarter', duration: '2 hrs', img: ALLEY_IMG, stops: 7 },
];

const places = [
  { name: 'Via Dolorosa', district: 'Christian Quarter', duration: '45 min', img: STEPS_IMG, access: 'Partial', status: 'partial' },
  { name: 'Mahane Yehuda', district: 'West Jerusalem', duration: '25 min', img: MARKET_IMG, access: 'Accessible', status: 'full' },
  { name: 'Dome of the Rock', district: 'Al-Haram Al-Sharif', duration: '12 min', img: DOME_IMG, access: 'Unverified', status: 'unknown' },
];

export default function HomeScreen({ currentJourney, onNavigate, onStartBuilder }) {
  const [activeTheme, setActiveTheme] = useState(null);
  const activeProgress = journeyProgress(currentJourney);

  return (
    <section className="home-screen">
      <header className="hero">
        <img className="hero__image" src={HERO_IMG} alt="Jerusalem Old City at golden hour" />
        <div className="hero__overlay" />

        <div className="hero__actions">
          <button type="button" className="icon-button pressable" aria-label="Notifications">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" />
            </svg>
          </button>
          <button type="button" className="icon-button icon-button--profile pressable" aria-label="Profile — Nour Mansour">NM</button>
        </div>

        <div className="hero__content">
          <div className="brand-mark">
            <span className="gold-dot" />
            <svg width="80" height="8" viewBox="0 0 80 8" fill="none" aria-hidden="true">
              <path d="M0 4 Q 20 1.5, 40 4 Q 60 6.5, 80 4" stroke="rgba(184,138,68,.55)" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <span>Al-Quds · القدس</span>
          </div>

          <h1>Jerusalem,<br /><span>your way.</span></h1>

          <button type="button" className="journey-cta pressable" onClick={onStartBuilder}>
            <span>
              <strong>Build My Journey</strong>
              <small>Personalized for you · 5 stops</small>
            </span>
            <span className="journey-cta__arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </header>

      <button type="button" className="active-journey pressable" onClick={() => onNavigate('journey')} aria-label={`Continue active journey: ${activeProgress.title}`}>
        <span className="progress-ring"><span>{activeProgress.completed}/{activeProgress.total}</span></span>
        <span className="active-journey__copy">
          <strong>{activeProgress.title}</strong>
          <small>{activeProgress.nextStop || 'Plan your next Jerusalem stop'} · next stop</small>
        </span>
        <span className="active-journey__link">Continue <span aria-hidden="true">›</span></span>
      </button>

      <div className="home-section">
        <p className="type-label">Browse by theme</p>
        <div className="theme-list" aria-label="Browse by theme">
          {themes.map(([label, count]) => {
            const selected = activeTheme === label;
            return (
              <button
                key={label}
                type="button"
                className={`theme-chip pressable${selected ? ' theme-chip--selected' : ''}`}
                aria-pressed={selected}
                onClick={() => setActiveTheme(selected ? null : label)}
              >
                {label} <span>{count}</span>
              </button>
            );
          })}
        </div>

        <SectionHeader title="Curated journeys" action="See all" onClick={() => onNavigate('journey')} />
      </div>

      <div className="journey-list">
        {journeys.map((journey) => <JourneyCard key={journey.title} journey={journey} onClick={() => onNavigate('journey')} />)}
      </div>

      <div className="home-section home-section--nearby">
        <SectionHeader title="Near you now" action="Map view" onClick={() => onNavigate('explore')} />
        {places.map((place) => <NearbyPlace key={place.name} place={place} />)}
      </div>

      <footer className="home-footer">
        <svg width="100%" height="20" viewBox="0 0 335 20" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path d="M0 10 Q 40 4, 80 10 Q 120 16, 160 10 Q 200 4, 240 10 Q 280 16, 335 10" stroke="rgba(28,36,33,.07)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="167" cy="10" r="3" fill="rgba(184,138,68,.35)" />
          <circle cx="167" cy="10" r="1.5" fill="rgba(184,138,68,.65)" />
        </svg>
        <p>QUDSPATH · JERUSALEM</p>
      </footer>
    </section>
  );
}

function journeyProgress(journey) {
  const stops = journey?.orderedStops || [];
  const visited = new Set((journey?.progress?.visitedStops || []).map(String));
  const skipped = new Set((journey?.progress?.skippedStops || []).map(String));
  const completed = new Set([...visited, ...skipped]).size;
  const next = stops.find(stop => !visited.has(String(stop.placeId)) && !skipped.has(String(stop.placeId)));
  const first = stops[0];
  return {
    title: first?.name?.en ? `${first.name.en} journey` : 'Your Journey',
    completed,
    total: stops.length || 0,
    nextStop: next?.name?.en || next?.name?.ar || next?.slug || '',
  };
}

function SectionHeader({ title, action, onClick }) {
  return (
    <div className="section-header">
      <p className="type-label">{title}</p>
      <button type="button" className="text-button pressable" onClick={onClick}>{action}</button>
    </div>
  );
}

function JourneyCard({ journey, onClick }) {
  return (
    <button type="button" className="journey-card pressable" onClick={onClick}>
      <span className="journey-card__image">
        <img src={journey.img} alt="" loading="lazy" />
        <span className="journey-card__shade" />
        <span className="journey-card__stops"><span className="gold-dot" /> ── {journey.stops} stops</span>
      </span>
      <strong>{journey.title}</strong>
      <span className="journey-card__arabic" lang="ar">{journey.arabic}</span>
      <span className="journey-card__meta"><span>{journey.meta}</span><span>{journey.duration}</span></span>
    </button>
  );
}

function NearbyPlace({ place }) {
  const symbol = { full: '✓', partial: '⚠', unknown: '?' }[place.status];
  return (
    <article className="nearby-place">
      <img src={place.img} alt="" loading="lazy" />
      <div>
        <p><strong>{place.name}</strong><span>{place.duration}</span></p>
        <p><span>{place.district}</span><small className={`access access--${place.status}`}>{symbol} {place.access}</small></p>
      </div>
    </article>
  );
}
