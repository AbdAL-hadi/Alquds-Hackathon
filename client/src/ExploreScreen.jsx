import { useEffect, useMemo, useState } from 'react';
import { listPlaces } from './placesApi.js';
import RouteMap from './components/RouteMap.jsx';
import { localizedValue } from './services/text.js';

const FILTERS = [
  { label: 'All', filters: {} },
  { label: 'History', filters: { interest: 'history' } },
  { label: 'Culture', filters: { interest: 'culture' } },
  { label: 'Food', filters: { interest: 'food' } },
  { label: 'Markets', filters: { category: 'market' } },
  { label: 'Restaurants', filters: { type: 'restaurant' } },
  { label: 'Hotels', filters: { type: 'hotel' } },
];
const FEATURED_PLACE_SLUG = 'damascus-gate-bab-al-amud';
const FALLBACK_IMAGES = {
  restaurant: 'https://images.unsplash.com/photo-1506972905718-359e73c4c49a?w=900&h=680&fit=crop&crop=center&auto=format',
  hotel: 'https://images.unsplash.com/photo-1565486514269-c07271f0a794?w=900&h=680&fit=crop&crop=center&auto=format',
  religious: 'https://images.unsplash.com/photo-1529079875474-0a66a1f176d0?w=900&h=680&fit=crop&crop=center&auto=format',
  default: 'https://images.unsplash.com/photo-1677750844105-446e04b84dad?w=900&h=680&fit=crop&crop=center&auto=format',
};

function fallbackImageFor(place) {
  return FALLBACK_IMAGES[place?.placeType] || FALLBACK_IMAGES[place?.category] || FALLBACK_IMAGES.default;
}

function buildExplorePlaces(catalog) {
  return (catalog || []).filter(place => place?.id).map(place => ({
    placeId: String(place.id),
    slug: place.slug,
    title: localizedValue(place.name, 'en') || place.slug,
    arabicName: localizedValue(place.name, 'ar'),
    context: localizedValue(place.description, 'en'),
    category: place.category || 'place',
    placeType: place.placeType || 'attraction',
    visitTime: place.visitMinutes ? `${place.visitMinutes} min` : 'Visit time unavailable',
    accessibility: place.stepFree === true ? 'Step-free' : '',
    image: place.imageUrl || fallbackImageFor(place),
    fallbackImage: fallbackImageFor(place),
    location: place.location,
    address: localizedValue(place.address, 'en'),
    cuisineType: localizedValue(place.cuisineType, 'en'),
  }));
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
  const [search, setSearch] = useState('');
  const [catalog, setCatalog] = useState({ status: 'loading', places: [] });
  const [catalogRetryToken, setCatalogRetryToken] = useState(0);
  const [addStateByPlaceId, setAddStateByPlaceId] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [journeyChoices, setJourneyChoices] = useState(null);
  const [pendingPlace, setPendingPlace] = useState(null);

  useEffect(() => setFilter(initialFilter), [initialFilter]);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    const selectedFilter = FILTERS.find(item => item.label === filter) || FILTERS[0];
    setCatalog(current => ({ ...current, status: 'loading' }));
    listPlaces({ ...selectedFilter.filters, search: search || undefined, published: true }, { signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) setCatalog({ status: 'ready', places: buildExplorePlaces(response?.data) });
      })
      .catch(error => {
        if (!controller.signal.aborted && error?.name !== 'AbortError') setCatalog({ status: 'error', places: [] });
      });
    return () => controller.abort();
  }, [catalogRetryToken, filter, search]);

  const visible = useMemo(() => catalog.places, [catalog.places]);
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
              <button key={item.label} type="button" className="pressable" aria-pressed={filter === item.label} onClick={() => setFilter(item.label)}>{item.label}</button>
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
                  <span><strong>{journey.title || 'Journey'}</strong><small>{journey.status} - {journey.stopsCount || 0} stops</small></span>
                  <span aria-hidden="true">&gt;</span>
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
      {featuredPlace && (
        <article className="featured-place">
          {featuredPlace.image && <img src={featuredPlace.image} alt="" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = featuredPlace.fallbackImage; }} />}
          <div>
            <small>Featured story</small>
            <h2>{featuredPlace.title}</h2>
            <p>{featuredPlace.context}</p>
            <button type="button" className="pressable" onClick={() => onViewPlace?.(featuredPlace)}>Explore story</button>
          </div>
        </article>
      )}
      <div className="place-grid">
        {places.map(place => <PlaceCard key={place.placeId} place={place} added={isAdded(place)} addState={addStateByPlaceId[place.placeId]} onAdd={() => onAdd(place)} onViewPlace={() => onViewPlace?.(place)} />)}
      </div>
    </div>
  );
}

function MapView({ places, isAdded, addStateByPlaceId, onAdd, onViewPlace }) {
  const mapStops = places.map(place => ({
    placeId: place.placeId,
    slug: place.slug,
    name: { ar: place.arabicName || place.title, en: place.title },
    description: { ar: place.arabicName || '', en: place.context },
    location: place.location,
    category: place.category,
    placeType: place.placeType,
  }));
  return (
    <div className="explore-map-view">
      <RouteMap stops={mapStops} className="explore-leaflet-map" onExplorePlace={onViewPlace} />
      {places[0] && <PlaceCard place={places[0]} added={isAdded(places[0])} addState={addStateByPlaceId[places[0].placeId]} onAdd={() => onAdd(places[0])} onViewPlace={() => onViewPlace?.(places[0])} compact />}
    </div>
  );
}

function PlaceCard({ place, added, addState = 'idle', onAdd, onViewPlace, compact }) {
  const saving = addState === 'saving';
  const label = saving ? 'Adding...' : addState === 'duplicate' ? 'Already added' : addState === 'error' ? 'Retry' : added ? 'Added' : 'Add';
  return (
    <article className={`${compact ? 'place-card place-card--compact' : 'place-card'} place-card--${place.placeType}`}>
      {place.image && <img src={place.image} alt="" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = place.fallbackImage; }} />}
      <div>
        <small>{place.placeType} - {place.category} - {place.visitTime}</small>
        <h2>{place.title}</h2>
        {place.arabicName && <p className="place-card__arabic" lang="ar">{place.arabicName}</p>}
        <p>{place.context}</p>
        {(place.cuisineType || place.address || place.accessibility) && <em>{place.cuisineType || place.address || place.accessibility}</em>}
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
        <button type="button" className="pressable" onClick={onDismiss} aria-label="Dismiss message">x</button>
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
