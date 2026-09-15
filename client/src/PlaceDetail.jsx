import { useState } from 'react';

const SOURCES = [
  ['UNESCO World Heritage Documentation', 'Historical record for the Old City of Jerusalem.', true],
  ['Riwaq Centre for Architectural Conservation', 'Survey of Mamluk structures in the Muslim Quarter.', true],
  ['Islamic Arts Museum Malaysia', 'Catalogue note on the Cotton Market and adjacent structures.', false],
];

export default function PlaceDetail({ onBack }) {
  const [expanded, setExpanded] = useState(false);
  const [listening, setListening] = useState(false);
  const [addState, setAddState] = useState('idle');
  const [accessOpen, setAccessOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  return (
    <section className="place-detail" aria-labelledby="place-title">
      <header className="place-hero">
        <img src="https://images.unsplash.com/photo-1653323749130-bbd89deb2e94?w=900&h=680&fit=crop&crop=center&auto=format" alt="Souq Al-Qattanin covered market" />
        <button type="button" className="place-back pressable" onClick={onBack} aria-label="Back to explore">
          <BackIcon />
        </button>
        <span>Markets</span>
        <div>
          <h1 id="place-title">Souq Al-Qattanin</h1>
          <p><MetaIcon />20 min visit <MetaIcon />Free entry <MetaIcon />7 min from Damascus Gate</p>
        </div>
      </header>

      <div className="place-body">
        <Section label="Why visit">
          <p>One of the best-preserved medieval markets in the Old City. The carved stone entrance and vaulted ceiling are among the finest examples of Mamluk craftsmanship in Jerusalem.</p>
        </Section>

        <Section label="Story">
          <p className={expanded ? 'place-story place-story--open' : 'place-story'}>
            Built around 1336 CE under the Mamluk sultan al-Nasir Muhammad ibn Qalawun, Souq Al-Qattanin — meaning “market of the cotton merchants” — once supplied the textile trade of the eastern Mediterranean. Its covered hall connects the western city to the Cotton Gate, making it one of the few markets that leads directly toward the Noble Sanctuary.
          </p>
          <button type="button" className="place-text-button pressable" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Show less' : 'Read full story'}
          </button>
        </Section>

        <button type="button" className="place-audio pressable" onClick={() => setListening(!listening)}>
          <span>{listening ? <PauseIcon /> : <PlayIcon />}</span>
          <div><strong>Listen · Audio guide</strong><i><b style={{ width: listening ? '48%' : '0%' }} /></i></div>
          <em>{listening ? '0:38' : '0:00'} / 1:20</em>
        </button>

        <Section label="Accessibility">
          <button type="button" className="access-card pressable" onClick={() => setAccessOpen(true)} aria-expanded={accessOpen}>
            <p><strong>Cobblestone</strong><strong>No stairs</strong><strong>Mild gradient</strong></p>
            <span>Partially verified <ChevronIcon open={accessOpen} /></span>
          </button>
        </Section>

        <Section label="Sources">
          <div className="place-source-list">
            {SOURCES.map(([name, desc, verified]) => (
              <p key={name}>
                <BookIcon />
                <span>{name}<small>{desc}</small></span>
                {verified && <em>Verified</em>}
              </p>
            ))}
          </div>
        </Section>
      </div>

      <footer className="place-footer">
        {addState === 'confirm' && <p>Adds approximately 18 minutes to your current journey.</p>}
        <div>
          <button
            type="button"
            className={addState === 'added' ? 'builder-continue builder-continue--success pressable' : 'builder-continue builder-continue--final pressable'}
            onClick={() => setAddState(addState === 'idle' ? 'confirm' : 'added')}
          >
            {addState === 'idle' && 'Add to current journey'}
            {addState === 'confirm' && 'Confirm — add stop'}
            {addState === 'added' && 'Added to journey'}
          </button>
          <button type="button" className="place-map-button pressable" onClick={() => setMapOpen(true)} aria-label="View on map">
            <MapPinIcon />
          </button>
        </div>
      </footer>

      {mapOpen && (
        <div className="sheet-layer">
          <button className="sheet-backdrop" type="button" aria-label="Close map" onClick={() => setMapOpen(false)} />
          <section className="place-map-sheet" role="dialog" aria-modal="true" aria-label="View on map">
            <span className="sheet-handle" />
            <h2>Souq Al-Qattanin</h2>
            <p>Old City, Muslim Quarter</p>
            <MiniMap />
            <button type="button" className="sheet-cancel pressable" onClick={() => setMapOpen(false)}>Close</button>
          </section>
        </div>
      )}

      {accessOpen && (
        <div className="sheet-layer">
          <button className="sheet-backdrop" type="button" aria-label="Close accessibility details" onClick={() => setAccessOpen(false)} />
          <section className="place-map-sheet access-sheet" role="dialog" aria-modal="true" aria-label="Route accessibility details">
            <span className="sheet-handle" />
            <h2>Route accessibility</h2>
            <p>Partially verified information for this stop.</p>
            <div className="place-details-box">
              <p><b>Walking effort</b><span>Low to moderate</span></p>
              <p><b>Surface</b><span>Old stone paving</span></p>
              <p><b>Stairs</b><span>No verified stairs</span></p>
              <p><b>Rest</b><span>Café nearby, around 2 min walk</span></p>
              <p><b>Wheelchair</b><span>Partially accessible — narrow sections</span></p>
            </div>
            <p className="access-sheet__note">Conditions can change. QudsPath only marks details as confirmed when verified data is available.</p>
            <button type="button" className="sheet-cancel pressable" onClick={() => setAccessOpen(false)}>Close</button>
          </section>
        </div>
      )}
    </section>
  );
}

function Section({ label, children }) {
  return <section className="place-section"><p className="stop-label">{label}</p>{children}</section>;
}

function MiniMap() {
  return (
    <svg className="mini-map" width="100%" height="220" viewBox="0 0 340 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="340" height="220" fill="#e8dfcb" />
      <g stroke="#c9b89b" strokeWidth="6" fill="none" strokeLinecap="round">
        <path d="M0 60Q80 55 170 65T340 60" /><path d="M0 120Q80 115 170 125T340 118" />
        <path d="M70 0Q74 55 72 110T70 220" /><path d="M148 0Q152 55 150 110T148 220" /><path d="M226 0Q230 55 228 110T226 220" />
      </g>
      <circle cx="170" cy="110" r="55" fill="rgba(184,138,68,.07)" stroke="rgba(184,138,68,.25)" strokeDasharray="4 3" />
      <circle cx="170" cy="110" r="14" fill="#153b32" /><circle cx="170" cy="110" r="5" fill="#b88a44" />
    </svg>
  );
}

function BackIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>;
}

function MetaIcon() {
  return <i aria-hidden="true" />;
}

function PlayIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M5 3l14 9-14 9V3z" /></svg>;
}

function PauseIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>;
}

function ChevronIcon({ open }) {
  return <svg className={open ? 'chevron chevron--open' : 'chevron'} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>;
}

function BookIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 016.5 17H20M4 4.5A2.5 2.5 0 016.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15z" /></svg>;
}

function MapPinIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z" /><circle cx="12" cy="10" r="3" /></svg>;
}
