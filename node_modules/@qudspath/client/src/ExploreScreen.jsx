import { useEffect, useMemo, useState } from 'react';
import { listPlaces } from './placesApi.js';
import { localizedValue } from './services/text.js';

const FILTERS = ['All', 'History', 'Culture', 'Food', 'Markets', 'Architecture', 'Heritage', 'Nearby'];
const FEATURED_PLACE_SLUG = 'damascus-gate-bab-al-amud';

const PLACE_PRESENTATIONS = [
  { slug: 'damascus-gate-bab-al-amud', title: 'Damascus Gate', category: 'History', visitTime: '15 min', context: 'The most dramatic entrance to the Old City. Ottoman-era walls over a Roman foundation.', accessibility: 'Step-free ramp', image: 'https://images.unsplash.com/photo-1660589946291-29bae19be87b?w=700&h=420&fit=crop&auto=format' },
  { slug: 'dome-of-the-rock', title: 'Dome of the Rock', category: 'Islamic Heritage', visitTime: '30 min', context: 'The gilded dome visible from every rooftop. Completed in 692 CE on the Noble Sanctuary.', accessibility: '', image: 'https://images.unsplash.com/photo-1529079688486-feaa9f516c9a?w=600&h=740&fit=crop&crop=top&auto=format' },
  { slug: 'souq-al-qattanin-cotton-merchants-market', title: 'Souq Al-Qattanin', category: 'Markets', visitTime: '20 min', context: 'The longest covered market in the Old City. Built in 1336 for cotton traders.', accessibility: 'Cobblestone surface', image: 'https://images.unsplash.com/photo-1506972905718-359e73c4c49a?w=600&h=420&fit=crop&auto=format' },
  { slug: 'mamluk-quarter-facades', title: 'Mamluk Quarter Facades', category: 'Architecture', visitTime: '25 min', context: 'Stone-carved geometric borders from the 14th century. Few visitors look up long enough to notice them.', accessibility: '', image: 'https://images.unsplash.com/photo-1777830801220-17fa8f94400e?w=900&h=540&fit=crop&crop=center&auto=format' },
  { slug: 'via-dolorosa-jerusalem', title: 'Via Dolorosa', category: 'Heritage', visitTime: '18 min', context: "A route through the city's narrowest lanes. Meditative regardless of faith.", accessibility: '', image: 'https://images.unsplash.com/photo-1677750844105-446e04b84dad?w=700&h=520&fit=crop&crop=center&auto=format' },
  { slug: 'mahane-yehuda-market', title: 'Mahane Yehuda', category: 'Markets', visitTime: '25 min', context: 'A lively Jerusalem market bringing together produce sellers, bakeries and local food makers.', accessibility: '', image: 'https://images.unsplash.com/photo-1506972905718-359e73c4c49a?w=600&h=500&fit=crop&auto=format' },
  { slug: 'abu-shukri', title: 'Abu Shukri', category: 'Food', visitTime: '25 min', context: 'A familiar Old City food stop, best before the lunch rush.', accessibility: '', image: '' },
];

function buildExplorePlaces(catalog) {
  const bySlug = new Map((catalog || []).map(place => [place.slug, place]));
  return PLACE_PRESENTATIONS.flatMap(presentation => {
    const place = bySlug.get(presentation.slug);
    if (!place?.id) return [];
    return [{
      ...presentation,
      placeId: String(place.id),
      slug: place.slug,
      title: localizedValue(place.name, 'en') || presentation.title,
      context: localizedValue(place.description, 'en') || presentation.context,
      visitTime: place.visitMinutes ? `${place.visitMinutes} min` : presentation.visitTime,
      accessibility: place.stepFree === true ? 'Step-free' : presentation.accessibility,
      image: place.imageUrl || presentation.image,
      location: place.location,
    }];
  });
}

function addErrorMessage(error) {
  if (error?.code === 'PLACE_NOT_FOUND') return 'This place is no longer available. Refresh Explore and try again.';
  if (error?.code === 'JOURNEY_NOT_FOUND') return 'Your selected journey is no longer available. Choose another journey and try again.';
  if (error?.code === 'JOURNEY_ARCHIVED' || error?.code === 'JOURNEY_COMPLETED') return 'This journey can no longer receive new places.';
  return error?.message || 'Could not add this place to your journey.';
}

export default function ExploreScreen({ currentJourney, onViewPlace, onAddPlace, onCreateJourney, onViewJourney, initialFilter = 'All' }) {
  const [filter, setFilter] = useState(initialFilter);
  const [mode, setMode] = useState('list');
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState({ status: 'loading', places: [] });
  const [catalogRetryToken, setCatalogRetryToken] = useState(0);
  const [addStateByPlaceId, setAddStateByPlaceId] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [journeyChoices, setJourneyChoices] = useState(null);
  const [pendingPlace, setPendingPlace] = useState(null);

  useEffect(() => setFilter(initialFilter), [initialFilter]);

  useEffect(() => {
    const controller = new AbortController();
    setCatalog(current => ({ ...current, status: 'loading' }));
    listPlaces({}, { signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) setCatalog({ status: 'ready', places: buildExplorePlaces(response?.data) });
      })
      .catch(error => {
        if (!controller.signal.aborted && error?.name !== 'AbortError') setCatalog({ status: 'error', places: [] });
      });
    return () => controller.abort();
  }, [catalogRetryToken]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.places.filter(place => {
      const byFilter = filter === 'All' || place.category.toLowerCase().includes(filter.toLowerCase());
      const byQuery = !q || `${place.title} ${place.category} ${place.context}`.toLowerCase().includes(q);
      return byFilter && byQuery;
    });
  }, [catalog.places, filter, query]);

  const existingPlaceIds = useMemo(() => new Set((currentJourney?.orderedStops || []).flatMap(stop => [String(stop.placeId), stop.slug].filter(Boolean))), [currentJourney]);
  const isAdded = place => {
    const state = addStateByPlaceId[place.placeId];
    return state === 'added' || state === 'duplicate' || existingPlaceIds.has(String(place.placeId)) || existingPlaceIds.has(String(place.slug));
  };
  const handleAdd = async (place, journeyId = null) => {
    if (!place?.placeId || addStateByPlaceId[place.placeId] === 'saving') return;
    setAddStateByPlaceId(states => ({ ...states, [place.placeId]: 'saving' }));
    setFeedback(null);
    try {
      if (!onAddPlace) throw new Error('Adding places is unavailable right now.');
      const result = await onAddPlace(place, journeyId);
      if (result?.requiresSelection) {
        setAddStateByPlaceId(states => ({ ...states, [place.placeId]: 'idle' }));
        setPendingPlace(place);
        setJourneyChoices(result.journeys || []);
        return;
      }
      if (result?.requiresCreate) {
        setAddStateByPlaceId(states => ({ ...states, [place.placeId]: 'idle' }));
        setPendingPlace(place);
        setFeedback({ type: 'create', message: 'Create a journey before adding places.' });
        return;
      }
      if (!result?.journey) throw new Error('The journey was not updated. Please try again.');
      const alreadyAdded = Boolean(result?.alreadyAdded);
      setAddStateByPlaceId(states => ({ ...states, [place.placeId]: alreadyAdded ? 'duplicate' : 'added' }));
      setFeedback({ type: alreadyAdded ? 'duplicate' : 'success', message: alreadyAdded ? 'This place is already in your journey' : 'Added to your journey', showJourney: true });
    } catch (error) {
      setAddStateByPlaceId(states => ({ ...states, [place.placeId]: 'error' }));
      setFeedback({ type: 'error', message: addErrorMessage(error), place });
    }
  };
  const selectJourney = journey => {
    const place = pendingPlace;
    setJourneyChoices(null);
    setPendingPlace(null);
    if (place) void handleAdd(place, journey.id);
  };

  return (
    <section className="explore-screen" aria-labelledby="explore-title">
      <header className="explore-header">
        <h1 id="explore-title">Explore Jerusalem</h1>
        <label className="search-box">
          <SearchIcon />
          <input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder="Search places, stories or experiences" />
        </label>
        <div className="explore-toolbar">
          <div className="filter-row" aria-label="Filter by category">
            {FILTERS.map(item => (
              <button key={item} type="button" className="pressable" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>
            ))}
          </div>
          <div className="view-toggle" aria-label="View mode">
            {['list', 'map'].map(item => (
              <button key={item} type="button" className="pressable" aria-pressed={mode === item} onClick={() => setMode(item)}>
                {item === 'list' ? <ListIcon /> : <MapIcon />}
              </button>
            ))}
          </div>
        </div>
      </header>

      {feedback && <AddFeedback feedback={feedback} onCreateJourney={onCreateJourney} onViewJourney={onViewJourney} onRetry={() => feedback.place && void handleAdd(feedback.place)} onDismiss={() => setFeedback(null)} />}

      {catalog.status === 'loading' && <p className="empty-note" role="status">Loading places...</p>}
      {catalog.status === 'error' && <p className="empty-note" role="alert">Could not load places. <button type="button" className="pressable" onClick={() => setCatalogRetryToken(token => token + 1)}>Retry</button></p>}
      {catalog.status === 'ready' && (mode === 'map'
        ? <MapView places={visible} isAdded={isAdded} addStateByPlaceId={addStateByPlaceId} onAdd={handleAdd} onViewPlace={onViewPlace} />
        : <ListView places={visible} isAdded={isAdded} addStateByPlaceId={addStateByPlaceId} onAdd={handleAdd} onViewPlace={onViewPlace} />)}

      {journeyChoices && (
        <div className="explore-modal-layer">
          <button type="button" className="explore-modal-backdrop" onClick={() => { setJourneyChoices(null); setPendingPlace(null); }} aria-label="Close journey selector" />
          <section className="explore-journey-selector" role="dialog" aria-modal="true" aria-labelledby="explore-journey-selector-title">
            <span className="sheet-handle" />
            <h2 id="explore-journey-selector-title">Choose a journey</h2>
            <p>Select which planned journey should receive this place.</p>
            <div className="explore-journey-options">
              {journeyChoices.map(journey => (
                <button key={journey.id} type="button" className="explore-journey-option pressable" onClick={() => selectJourney(journey)}>
                  <span><strong>{journey.title || 'Journey'}</strong><small>{journey.status} · {journey.stopsCount || 0} stops</small></span>
                  <span aria-hidden="true">›</span>
                </button>
              ))}
            </div>
            <button type="button" className="sheet-cancel pressable" onClick={() => { setJourneyChoices(null); setPendingPlace(null); }}>Cancel</button>
          </section>
        </div>
      )}
    </section>
  );
}

function ListView({ places, isAdded, addStateByPlaceId, onAdd, onViewPlace }) {
  if (places.length === 0) return <p className="empty-note">No places found for this filter.</p>;
  const featuredPlace = places.find(place => place.slug === FEATURED_PLACE_SLUG);

  return (
    <div className="explore-list">
      <article className="featured-place">
        <img src="https://images.unsplash.com/photo-1777830801220-17fa8f94400e?w=900&h=540&fit=crop&crop=center&auto=format" alt="" />
        <div>
          <small>Featured story</small>
          <h2>Stories behind the Old City gates</h2>
          <p>Each of Jerusalem's gates tells a different chapter layered into the same stone.</p>
          {featuredPlace && <button type="button" className="pressable" onClick={() => onViewPlace?.(featuredPlace)}>Explore story</button>}
        </div>
      </article>
      <div className="place-grid">
        {places.map(place => <PlaceCard key={place.placeId} place={place} added={isAdded(place)} addState={addStateByPlaceId[place.placeId]} onAdd={() => onAdd(place)} onViewPlace={() => onViewPlace?.(place)} />)}
      </div>
    </div>
  );
}

function MapView({ places, isAdded, addStateByPlaceId, onAdd, onViewPlace }) {
  const firstPlace = places.find(place => place?.placeId);
  const [selected, setSelected] = useState(firstPlace?.placeId || null);
  const selectedPlace = places.find(place => place.placeId === selected) || firstPlace;

  return (
    <div className="explore-map-view">
      <div className="explore-map">
        <svg width="100%" height="268" viewBox="0 0 280 268" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <rect width="280" height="268" fill="#e8dfcb" />
          <g stroke="#c9b89b" strokeWidth="5" fill="none" strokeLinecap="round">
            <path d="M0 50Q60 44 120 58T280 48" /><path d="M0 102Q55 95 120 108T280 100" /><path d="M0 155Q60 148 120 162T280 152" />
            <path d="M58 0Q62 70 60 140T58 268" /><path d="M115 0Q120 70 118 140T116 268" /><path d="M172 0Q177 70 175 140T173 268" />
          </g>
          {places.map((place, position) => {
            const points = [[88, 48], [162, 102], [118, 95], [152, 68], [108, 132], [78, 80]];
            const [cx, cy] = points[position] || [80 + position * 18, 150];
            const active = selected === place.placeId;
            return (
              <g key={place.placeId} onClick={() => setSelected(place.placeId)}>
                <circle cx={cx} cy={cy} r={active ? 14 : 10} fill={isAdded(place) ? '#47775f' : active ? '#153b32' : '#fff'} stroke="#b88a44" strokeWidth="1.5" />
                <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize="6" fontWeight="700" fill={active || isAdded(place) ? '#fff' : '#153b32'}>{place.category.slice(0, 3).toUpperCase()}</text>
              </g>
            );
          })}
        </svg>
        <span>Tap a pin to see details</span>
      </div>
      {selectedPlace && <PlaceCard place={selectedPlace} added={isAdded(selectedPlace)} addState={addStateByPlaceId[selectedPlace.placeId]} onAdd={() => onAdd(selectedPlace)} onViewPlace={() => onViewPlace?.(selectedPlace)} compact />}
    </div>
  );
}

function PlaceCard({ place, added, addState = 'idle', onAdd, onViewPlace, compact }) {
  const saving = addState === 'saving';
  const label = saving ? 'Adding...' : addState === 'duplicate' ? 'Already added' : addState === 'error' ? 'Retry' : added ? 'Added' : 'Add';
  return (
    <article className={compact ? 'place-card place-card--compact' : 'place-card'}>
      {place.image && <img src={place.image} alt="" />}
      <div>
        <small>{place.category} · {place.visitTime}</small>
        <h2>{place.title}</h2>
        <p>{place.context}</p>
        {place.accessibility && <em>{place.accessibility}</em>}
        <div>
          <button type="button" className="pressable" onClick={onViewPlace}>Explore place</button>
          <button type="button" className="pressable" aria-pressed={added} aria-busy={saving} disabled={saving} onClick={onAdd}>{label}</button>
        </div>
      </div>
    </article>
  );
}

function AddFeedback({ feedback, onCreateJourney, onViewJourney, onRetry, onDismiss }) {
  return (
    <div className={`explore-add-feedback explore-add-feedback--${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>
      <strong>{feedback.message}</strong>
      <div>
        {feedback.showJourney && <button type="button" className="pressable" onClick={onViewJourney}>View Journey</button>}
        {feedback.type === 'create' && <button type="button" className="pressable" onClick={onCreateJourney}>Create a journey</button>}
        {feedback.type === 'error' && <button type="button" className="pressable" onClick={onRetry}>Retry</button>}
        <button type="button" className="pressable" onClick={onDismiss} aria-label="Dismiss message">×</button>
      </div>
    </div>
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
