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

const ExploreIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7.5" />
    <path d="M20.5 20.5l-3.8-3.8" />
  </svg>
);

const PassportIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="2.5" width="16" height="19" rx="2.5" />
    <circle cx="12" cy="10" r="3" />
    <path d="M7 17.5h10M7 7h2M7 13.5h2" />
  </svg>
);

const tabs = [
  ['home', 'Home', HomeIcon],
  ['journey', 'Journey', JourneyIcon],
  ['explore', 'Explore', ExploreIcon],
  ['passport', 'Passport', PassportIcon],
];

export default function BottomNav({ active, onChange }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {tabs.map(([id, label, Icon]) => {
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
