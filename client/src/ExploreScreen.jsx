import { useEffect, useMemo, useState } from 'react';

const FILTERS = ['All', 'History', 'Culture', 'Food', 'Markets', 'Architecture', 'Heritage', 'Nearby'];

const PLACES = [
  ['damascus', 'Damascus Gate', 'History', '15 min', 'The most dramatic entrance to the Old City. Ottoman-era walls over a Roman foundation.', 'Step-free ramp', 'https://images.unsplash.com/photo-1660589946291-29bae19be87b?w=700&h=420&fit=crop&auto=format'],
  ['dome', 'Dome of the Rock', 'Islamic Heritage', '30 min', 'The gilded dome visible from every rooftop. Completed in 692 CE on the Noble Sanctuary.', '', 'https://images.unsplash.com/photo-1529079688486-feaa9f516c9a?w=600&h=740&fit=crop&crop=top&auto=format'],
  ['market', 'Souq Al-Qattanin', 'Markets', '20 min', 'The longest covered market in the Old City. Built in 1336 for cotton traders.', 'Cobblestone surface', 'https://images.unsplash.com/photo-1506972905718-359e73c4c49a?w=600&h=420&fit=crop&auto=format'],
  ['mamluk', 'Mamluk Quarter Facades', 'Architecture', '25 min', 'Stone-carved geometric borders from the 14th century. Few visitors look up long enough to notice them.', '', 'https://images.unsplash.com/photo-1777830801220-17fa8f94400e?w=900&h=540&fit=crop&crop=center&auto=format'],
  ['via', 'Via Dolorosa', 'Heritage', '18 min', "A route through the city's narrowest lanes. Meditative regardless of faith.", '', 'https://images.unsplash.com/photo-1677750844105-446e04b84dad?w=700&h=520&fit=crop&crop=center&auto=format'],
  ['hummus', 'Abu Shukri', 'Food', '25 min', 'A familiar Old City food stop, best before the lunch rush.', '', ''],
];

export default function ExploreScreen({ onViewPlace, initialFilter = 'All' }) {
  const [filter, setFilter] = useState(initialFilter);
  const [mode, setMode] = useState('list');
  const [query, setQuery] = useState('');
  const [added, setAdded] = useState([]);

  useEffect(() => setFilter(initialFilter), [initialFilter]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PLACES.filter((place) => {
      const [, name, category, , context] = place;
      const byFilter = filter === 'All' || category.toLowerCase().includes(filter.toLowerCase());
      const byQuery = !q || `${name} ${category} ${context}`.toLowerCase().includes(q);
      return byFilter && byQuery;
    });
  }, [filter, query]);

  const toggleAdded = (id) => setAdded((items) => items.includes(id) ? items.filter((x) => x !== id) : [...items, id]);

  return (
    <section className="explore-screen" aria-labelledby="explore-title">
      <header className="explore-header">
        <h1 id="explore-title">Explore Jerusalem</h1>
        <label className="search-box">
          <SearchIcon />
          <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Search places, stories or experiences" />
        </label>
        <div className="explore-toolbar">
          <div className="filter-row" aria-label="Filter by category">
            {FILTERS.map((item) => (
              <button key={item} type="button" className="pressable" aria-pressed={filter === item} onClick={() => setFilter(item)}>
                {item}
              </button>
            ))}
          </div>
          <div className="view-toggle" aria-label="View mode">
            {['list', 'map'].map((item) => (
              <button key={item} type="button" className="pressable" aria-pressed={mode === item} onClick={() => setMode(item)}>
                {item === 'list' ? <ListIcon /> : <MapIcon />}
              </button>
            ))}
          </div>
        </div>
      </header>

      {mode === 'map' ? (
        <MapView places={visible} added={added} onAdd={toggleAdded} onViewPlace={onViewPlace} />
      ) : (
        <ListView places={visible} added={added} onAdd={toggleAdded} onViewPlace={onViewPlace} />
      )}
    </section>
  );
}

function ListView({ places, added, onAdd, onViewPlace }) {
  if (places.length === 0) {
    return <p className="empty-note">No places found for this filter.</p>;
  }

  return (
    <div className="explore-list">
      <article className="featured-place">
        <img src="https://images.unsplash.com/photo-1777830801220-17fa8f94400e?w=900&h=540&fit=crop&crop=center&auto=format" alt="" />
        <div>
          <small>Featured story</small>
          <h2>Stories behind the Old City gates</h2>
          <p>Each of Jerusalem's gates tells a different chapter layered into the same stone.</p>
          <button type="button" className="pressable" onClick={onViewPlace}>Explore story</button>
        </div>
      </article>

      <div className="place-grid">
        {places.map((place) => (
          <PlaceCard key={place[0]} place={place} added={added.includes(place[0])} onAdd={() => onAdd(place[0])} onViewPlace={onViewPlace} />
        ))}
      </div>
    </div>
  );
}

function MapView({ places, added, onAdd, onViewPlace }) {
  const [selected, setSelected] = useState(places[0]?.[0] ?? null);
  const selectedPlace = places.find((place) => place[0] === selected) ?? places[0];

  return (
    <div className="explore-map-view">
      <div className="explore-map">
        <svg width="100%" height="268" viewBox="0 0 280 268" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="280" height="268" fill="#e8dfcb" />
          <g stroke="#c9b89b" strokeWidth="5" fill="none" strokeLinecap="round">
            <path d="M0 50Q60 44 120 58T280 48" />
            <path d="M0 102Q55 95 120 108T280 100" />
            <path d="M0 155Q60 148 120 162T280 152" />
            <path d="M58 0Q62 70 60 140T58 268" />
            <path d="M115 0Q120 70 118 140T116 268" />
            <path d="M172 0Q177 70 175 140T173 268" />
          </g>
          {places.map((place, index) => {
            const [id, , category] = place;
            const points = [[88, 48], [162, 102], [118, 95], [152, 68], [108, 132], [78, 80]];
            const [cx, cy] = points[index] ?? [80 + index * 18, 150];
            const active = selected === id;
            return (
              <g key={id} onClick={() => setSelected(id)}>
                <circle cx={cx} cy={cy} r={active ? 14 : 10} fill={added.includes(id) ? '#47775f' : active ? '#153b32' : '#fff'} stroke="#b88a44" strokeWidth="1.5" />
                <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize="6" fontWeight="700" fill={active || added.includes(id) ? '#fff' : '#153b32'}>
                  {category.slice(0, 3).toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
        <span>Tap a pin to see details</span>
      </div>

      {selectedPlace && (
        <PlaceCard place={selectedPlace} added={added.includes(selectedPlace[0])} onAdd={() => onAdd(selectedPlace[0])} onViewPlace={onViewPlace} compact />
      )}
    </div>
  );
}

function PlaceCard({ place, added, onAdd, onViewPlace, compact }) {
  const [id, name, category, time, context, access, image] = place;

  return (
    <article className={compact ? 'place-card place-card--compact' : 'place-card'}>
      {image && <img src={image} alt="" />}
      <div>
        <small>{category} · {time}</small>
        <h2>{name}</h2>
        <p>{context}</p>
        {access && <em>{access}</em>}
        <div>
          <button type="button" className="pressable" onClick={onViewPlace}>Explore place</button>
          <button type="button" className="pressable" aria-pressed={added} onClick={onAdd}>{added ? 'Added' : 'Add'}</button>
        </div>
      </div>
    </article>
  );
}

function SearchIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>;
}

function ListIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>;
}

function MapIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 6l7-4 8 4 7-4v16l-7 4-8-4-7 4V6zM8 2v16M16 6v16" /></svg>;
}
