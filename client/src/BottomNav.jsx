const HomeIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
    <path d="M9 21V12h6v9" />
  </svg>
);

const JourneyIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="5.5" cy="17.5" r="2.5" />
    <circle cx="18.5" cy="6.5" r="2.5" />
    <path d="M5.5 15C5.5 10 9 8.5 13 8.5h3" />
    <path d="M14 5l4.5 1.5-1.5 4" />
  </svg>
);

const FeedIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8" cy="9" r="1.5" />
    <path d="M3 16l4.5-4.5 3.5 3 2.5-2.5L21 17" />
  </svg>
);

const MapIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z" />
    <path d="M9 3v15M15 6v15" />
  </svg>
);

const ProfileIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="2.5" width="16" height="19" rx="2.5" />
    <circle cx="12" cy="10" r="3" />
    <path d="M7 17.5h10M7 7h2M7 13.5h2" />
  </svg>
);

const Tour3DIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m12 2.8 8 4.5v9.4l-8 4.5-8-4.5V7.3l8-4.5Z" />
    <path d="m4.3 7.5 7.7 4.3 7.7-4.3M12 11.8v9" />
  </svg>
);

const tabs = [
  ['home', 'Home', HomeIcon],
  ['journey', 'Journey', JourneyIcon],
  ['feed', 'Feed', FeedIcon],
  ['map', 'Map', MapIcon],
  ['tour3d', '3D Tour', Tour3DIcon],
  ['profile', 'Profile', ProfileIcon],
];

export default function BottomNav({ active, onChange, currentUser = null }) {
  const visibleTabs = currentUser?.role === 'tour_guide'
    ? tabs.map(tab => (tab[0] === 'journey' ? ['guide', 'Guide', JourneyIcon] : tab))
    : tabs;
  return (
    <nav className="bottom-nav bottom-nav--six" aria-label="Main navigation">
      {visibleTabs.map(([id, label, Icon]) => {
        const isActive = id === active;
        return (
          <button
            key={id}
            type="button"
            className="bottom-nav__item pressable"
            aria-current={isActive ? 'page' : undefined}
            aria-label={label}
            onClick={() => !isActive && onChange(id)}
          >
            {isActive && <span className="bottom-nav__indicator" />}
            <Icon />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
