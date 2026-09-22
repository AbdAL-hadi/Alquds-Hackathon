import { useEffect, useState } from 'react';
import { listEvents } from './eventsApi.js';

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

const themeFilters = {
  'Sacred Sites': 'Heritage',
  Markets: 'Markets',
  History: 'History',
  'Food & Craft': 'Food',
};

const journeys = [
  {
    slug: 'old-city-circuit',
    title: 'Old City Circuit',
    arabic: 'دورة البلد القديم',
    meta: '4 quarters · 3.2 km',
    duration: '3–4 hrs',
    img: STONE_IMG,
    stops: 5,
    template: {
      availableHours: 4,
      startLocation: 'Damascus Gate',
      startCoordinates: { longitude: 35.22962, latitude: 31.78212 },
      curatedPlaceSlugs: [
        'damascus-gate-bab-al-amud',
        'souq-al-qattanin-cotton-merchants-market',
        'al-aqsa-mosque-al-haram-al-sharif',
        'via-dolorosa-jerusalem',
        'church-of-the-holy-sepulchre',
      ],
      selectedInterestIds: ['history', 'markets', 'architecture'],
      interests: ['history', 'culture', 'walking'],
    },
  },
  {
    slug: 'sufi-pathways',
    title: 'Sufi Pathways',
    arabic: 'مسالك صوفية',
    meta: 'Muslim Quarter',
    duration: '2 hrs',
    img: ALLEY_IMG,
    stops: 7,
    template: {
      availableHours: 2,
      startLocation: 'Damascus Gate',
      startCoordinates: { longitude: 35.22962, latitude: 31.78212 },
      curatedPlaceSlugs: [
        'damascus-gate-bab-al-amud',
        'souq-al-qattanin-cotton-merchants-market',
        'al-aqsa-mosque-al-haram-al-sharif',
      ],
      selectedInterestIds: ['islamic', 'hidden', 'culture'],
      interests: ['spirituality', 'history', 'culture', 'walking'],
    },
  },
];

const places = [
  { placeId: 'via-dolorosa-jerusalem', slug: 'via-dolorosa-jerusalem', title: 'Via Dolorosa', subtitle: 'Christian Quarter', image: STEPS_IMG, distance: '45 min', accessibilityStatus: 'partial' },
  { placeId: 'mahane-yehuda-market', slug: 'mahane-yehuda-market', title: 'Mahane Yehuda', subtitle: 'West Jerusalem', image: MARKET_IMG, distance: '25 min', accessibilityStatus: 'full' },
  { placeId: 'dome-of-the-rock', slug: 'dome-of-the-rock', title: 'Dome of the Rock', subtitle: 'Al-Haram Al-Sharif', image: DOME_IMG, distance: '12 min', accessibilityStatus: 'unknown' },
];

export default function HomeScreen({ currentJourney, onNavigate, onStartBuilder, onStartStay, onViewPlace, onExploreTheme, onOpenJourneyTemplate, onOpenEvents, onOpenEvent }) {
  const [activeTheme, setActiveTheme] = useState(null);
  const [pendingJourney, setPendingJourney] = useState(null);
  const activeProgress = journeyProgress(currentJourney);
  const hasJourney = activeProgress.total > 0;
  const [events, setEvents] = useState([]);
  useEffect(() => { let active = true; listEvents({ date: 'upcoming', limit: 3 }).then(response => { if (active) setEvents(response.data || []); }).catch(() => {}); return () => { active = false; }; }, []);

  return (
    <section className="home-screen">
      <header className="hero">
        <img className="hero__image" src={HERO_IMG} alt="Jerusalem Old City at golden hour" />
        <div className="hero__overlay" />

        <div className="hero__actions">
          <button type="button" className="icon-button pressable" aria-label="Open community feed" onClick={() => onNavigate('feed')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 01-3.46 0" />
            </svg>
          </button>
          <button type="button" className="icon-button icon-button--profile pressable" aria-label="Open profile" onClick={() => onNavigate('profile')}>
            <ProfileGlyph />
          </button>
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

          <div className="home-plan-actions" aria-label="Choose how to plan Jerusalem">
            <button type="button" className="journey-cta home-plan-option home-plan-option--primary pressable" onClick={onStartStay}>
              <span className="home-plan-option__icon" aria-hidden="true"><PlanStayIcon /></span>
              <span className="home-plan-option__copy"><strong>Plan my full stay</strong>
                <small>Daily journeys, stay, meals &amp; budget</small>
              </span>
              <span className="journey-cta__arrow" aria-hidden="true">→</span>
            </button>
            <button type="button" className="home-plan-option home-plan-option--secondary pressable" onClick={onStartBuilder}>
              <span className="home-plan-option__icon" aria-hidden="true"><SingleJourneyIcon /></span>
              <span className="home-plan-option__copy"><strong>Create a single journey</strong><small>Build one route for today</small></span>
              <span className="journey-cta__arrow" aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </header>

      <button type="button" className="active-journey pressable" onClick={() => hasJourney ? onNavigate('journey') : onStartBuilder()} aria-label={hasJourney ? `Continue active journey: ${activeProgress.title}` : 'Plan your first journey'}>
        <span className="progress-ring"><span>{hasJourney ? `${activeProgress.completed}/${activeProgress.total}` : 'Start'}</span></span>
        <span className="active-journey__copy">
          <strong>{hasJourney ? activeProgress.title : 'No active journey yet'}</strong>
          <small>{hasJourney ? `${activeProgress.nextStop || 'Plan your next Jerusalem stop'} · next stop` : 'Build a route that matches your time and interests'}</small>
        </span>
        <span className="active-journey__link">{hasJourney ? 'Continue' : 'Plan'} <span aria-hidden="true">›</span></span>
      </button>

      <button type="button" className="story-entry pressable" onClick={() => onNavigate('video-library')} aria-label="Open Jerusalem Stories">
        <span className="story-entry__icon" aria-hidden="true"><StoriesIcon /></span>
        <span className="story-entry__copy">
          <strong>Stories of Jerusalem</strong>
          <small>Watch cultural videos before your next stop</small>
        </span>
        <span className="story-entry__link">Watch <span aria-hidden="true">&rsaquo;</span></span>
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
                onClick={() => {
                  setActiveTheme(label);
                  onExploreTheme?.(themeFilters[label] || 'All');
                }}
              >
                {label} <span>{count}</span>
              </button>
            );
          })}
        </div>

        <SectionHeader title="Curated journeys" action="See all" onClick={() => onNavigate('journey')} />
      </div>

      <div className="journey-list">
        {journeys.map((journey) => <JourneyCard key={journey.slug} journey={journey} onClick={() => setPendingJourney(journey)} />)}
      </div>

      <div className="home-section home-section--nearby">
        <SectionHeader title="Near you now" action="Map view" onClick={() => onNavigate('explore')} />
        {places.map((place) => <NearbyPlace key={place.placeId} place={place} onClick={onViewPlace} />)}
      </div>

      {events.length > 0 && <section className="home-section home-events" dir="rtl" aria-labelledby="home-events-title"><SectionHeader title="فعاليات قريبة منك" action="عرض كل الفعاليات" onClick={onOpenEvents} /><div className="home-events-list">{events.map(event => <button type="button" key={event.id} className="home-event-card pressable" onClick={() => onOpenEvent?.(event.id)}><span>{event.coverImage && <img src={event.coverImage} alt="" loading="lazy" />}</span><strong>{event.titleAr}</strong><small>{new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'short' }).format(new Date(event.startsAt))} · {event.locationName}</small></button>)}</div></section>}

      <footer className="home-footer">
        <svg width="100%" height="20" viewBox="0 0 335 20" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path d="M0 10 Q 40 4, 80 10 Q 120 16, 160 10 Q 200 4, 240 10 Q 280 16, 335 10" stroke="rgba(28,36,33,.07)" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="167" cy="10" r="3" fill="rgba(184,138,68,.35)" />
          <circle cx="167" cy="10" r="1.5" fill="rgba(184,138,68,.65)" />
        </svg>
        <p>QUDSPATH · JERUSALEM</p>
      </footer>

      {pendingJourney && (
        <ConfirmJourneyDialog
          journey={pendingJourney}
          onCancel={() => setPendingJourney(null)}
          onConfirm={() => {
            const selected = pendingJourney;
            setPendingJourney(null);
            onOpenJourneyTemplate?.(selected);
          }}
        />
      )}
    </section>
  );
}

function PlanStayIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v15H4z" /><path d="M8 3v4M16 3v4M4 10h16" /><path d="M8 14h3M8 17h6" /></svg>;
}

function SingleJourneyIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 19c3-7 5-11 10-14" /><path d="M12 5h3v3" /><circle cx="5" cy="19" r="2" /><circle cx="17" cy="5" r="2" /></svg>;
}

function StoriesIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h12a2 2 0 012 2v8a2 2 0 01-2 2H4z" /><path d="M18 10l4-2v8l-4-2" /><path d="M8 10l4 2-4 2z" /></svg>;
}

function ProfileGlyph() {
  return (
    <svg className="profile-glyph" width="34" height="34" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.2" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="12" cy="9.8" r="3.2" stroke="currentColor" strokeWidth="1.9" />
      <path d="M6.2 18.2c1.4-3.4 3.4-5.1 5.8-5.1s4.4 1.7 5.8 5.1" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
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
    title: journey?.journeyTitle || (first?.name?.en ? `${first.name.en} journey` : 'Your Journey'),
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

function ConfirmJourneyDialog({ journey, onCancel, onConfirm }) {
  return (
    <div className="journey-confirm-overlay" role="presentation">
      <button type="button" className="journey-confirm-backdrop" aria-label="Cancel journey selection" onClick={onCancel} />
      <section className="journey-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="journey-confirm-title">
        <span className="journey-confirm-icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z" />
            <path d="M9 3v15M15 6v15" />
          </svg>
        </span>
        <p className="stop-label">تثبيت الرحلة</p>
        <h2 id="journey-confirm-title">هل أنت متأكد من تثبيت هذه الرحلة؟</h2>
        <p>سيتم اعتماد رحلة <strong>{journey.title}</strong> كرحلة جديدة يمكنك متابعتها من صفحة Journey.</p>
        <div className="journey-confirm-actions">
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={onConfirm}>تثبيت الرحلة</button>
          <button type="button" className="updated-secondary pressable" onClick={onCancel}>إلغاء</button>
        </div>
      </section>
    </div>
  );
}

function NearbyPlace({ place, onClick }) {
  const symbol = { full: '✓', partial: '!', unknown: '?' }[place.accessibilityStatus];
  return (
    <button type="button" className="nearby-place pressable" onClick={() => onClick?.(place.placeId, place)} aria-label={`Open ${place.title}`}>
      <img src={place.image} alt="" loading="lazy" />
      <div>
        <p><strong>{place.title}</strong><span>{place.distance}</span></p>
        <p><span>{place.subtitle}</span><small className={`access access--${place.accessibilityStatus}`}>{symbol} {accessibilityLabel(place.accessibilityStatus)}</small></p>
      </div>
    </button>
  );
}

function accessibilityLabel(status) {
  return { full: 'Accessible', partial: 'Partial', unknown: 'Unverified' }[status] || 'Unverified';
}
