import { useState } from 'react';

const OPTIONS = {
  Rest: [
    ['Nearest Rest Point', '3 min', '210 m', 'Free', 'Shaded seating', 12],
    ['Quiet Café', '5 min', '360 m', '$', 'Step-free entry', 20],
    ['Public Seating Area', '6 min', '430 m', 'Free', 'Hours unknown', 15],
  ],
  Food: [
    ['Abu Shukri Hummus', '4 min', '280 m', '$', 'Accessibility not verified', 25],
    ['Ottoman Café', '7 min', '490 m', '$$', 'Lift available', 35],
  ],
  Restroom: [
    ['Public Facility — Damascus Gate', '2 min', '140 m', 'Free', 'Accessible stall', 8],
    ['Jaffa Gate Visitor Centre', '8 min', '580 m', 'Free', 'Hours may vary', 20],
  ],
  Prayer: [
    ['Al-Aqsa Mosque', '5 min', '350 m', 'Free', 'Prayer times only', 30],
    ['Al-Khanqah Mosque', '4 min', '270 m', 'Free', 'Hours not confirmed', 20],
  ],
};

export default function NearbyEssentialsSheet({ onClose, onAddStop }) {
  const [filter, setFilter] = useState('Rest');
  const [pending, setPending] = useState(null);
  const [added, setAdded] = useState(null);

  return (
    <div className="sheet-layer">
      <button className="sheet-backdrop" type="button" aria-label="Close nearby essentials" onClick={onClose} />
      <section className="nearby-sheet" role="dialog" aria-modal="true" aria-label="Nearby essentials">
        <span className="sheet-handle" />
        <div className="nearby-head">
          <h2>What do you need nearby?</h2>
          <button type="button" className="icon-button pressable" onClick={onClose} aria-label="Close">×</button>
        </div>

        <NearbyMap />

        <div className="nearby-filters" role="tablist" aria-label="Nearby category">
          {Object.keys(OPTIONS).map((item) => (
            <button key={item} type="button" className="pressable" aria-selected={filter === item} onClick={() => { setFilter(item); setPending(null); }}>
              {item}
            </button>
          ))}
        </div>

        <div className="nearby-list">
          {OPTIONS[filter].map((place) => {
            const [name, walk, distance, cost, note, impact] = place;
            const isPending = pending === name;
            const isAdded = added === name;
            return (
              <article key={name} className={isPending ? 'nearby-row nearby-row--pending' : 'nearby-row'}>
                <div className="nearby-time">
                  <strong>{walk.split(' ')[0]}</strong>
                  <span>min walk</span>
                  <small>{distance}</small>
                </div>
                <div className="nearby-info">
                  <h3>{name}</h3>
                  <p><span>{cost}</span><span>{note}</span></p>
                  {isPending && <em>Adds approximately {impact} minutes to your journey.</em>}
                </div>
                {isAdded ? (
                  <b className="nearby-added">Added</b>
                ) : (
                  <button type="button" className="pressable" onClick={() => isPending ? (setAdded(name), onAddStop?.(name)) : setPending(name)}>
                    {isPending ? 'Confirm' : 'Add stop'}
                  </button>
                )}
              </article>
            );
          })}
        </div>

        <p className="nearby-note">Walk times are estimates. Opening hours and accessibility may not always be verified.</p>
      </section>
    </div>
  );
}

function NearbyMap() {
  return (
    <div className="nearby-map" aria-hidden="true">
      <svg width="100%" height="136" viewBox="0 0 240 136" preserveAspectRatio="xMidYMid slice">
        <rect width="240" height="136" fill="#e8dfcb" />
        <g stroke="#c9b89b" strokeWidth="5" fill="none" strokeLinecap="round">
          <path d="M0 55Q60 50 110 65T240 55" /><path d="M0 95Q55 88 110 100T240 95" />
          <path d="M65 0Q68 50 66 136" /><path d="M130 0Q133 50 131 136" /><path d="M185 0Q188 50 186 136" />
        </g>
        <circle cx="110" cy="85" r="54" fill="rgba(184,138,68,.06)" stroke="rgba(184,138,68,.18)" strokeDasharray="3 3" />
        {[[158, 50, '3m'], [72, 58, '5m'], [190, 90, '6m']].map(([cx, cy, label]) => (
          <g key={label}>
            <line x1="110" y1="85" x2={cx} y2={cy} stroke="rgba(184,138,68,.25)" strokeDasharray="3 3" />
            <circle cx={cx} cy={cy} r="12" fill="#fff" stroke="#b88a44" strokeWidth="1.5" />
            <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize="8" fontWeight="700" fill="#153b32">{label}</text>
          </g>
        ))}
        <circle cx="110" cy="85" r="13" fill="rgba(21,59,50,.12)" />
        <circle cx="110" cy="85" r="7" fill="#153b32" stroke="#fff" strokeWidth="2" />
        <circle cx="110" cy="85" r="3" fill="#b88a44" />
      </svg>
    </div>
  );
}
