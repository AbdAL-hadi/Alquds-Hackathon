import { divIcon } from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { useEffect, useMemo, useState } from 'react';
import { listPlaces } from './placesApi.js';
import { getCurrentLocation, distanceMeters } from './services/geolocation.js';
import { localizedValue } from './services/text.js';

const JERUSALEM_CENTER = [31.7784, 35.2296];
const NEARBY_JOURNEY_METERS = 850;
const AR_LOADING = '\u062c\u0627\u0631\u064a \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0623\u0645\u0627\u0643\u0646...';
const AR_LOAD_ERROR = '\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u062e\u0631\u064a\u0637\u0629.';
const AR_RETRY = '\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629';
const AR_EMPTY = '\u0644\u0627 \u062a\u0648\u062c\u062f \u0623\u0645\u0627\u0643\u0646 \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0647\u0630\u0647 \u0627\u0644\u0641\u0644\u0627\u062a\u0631.';
const AR_LOCATION_ERROR = '\u062a\u0639\u0630\u0631 \u062a\u062d\u062f\u064a\u062f \u0645\u0648\u0642\u0639\u0643.';

const categoryLabels = Object.freeze({
  landmark: '\u0645\u0639\u0644\u0645 \u0633\u064a\u0627\u062d\u064a',
  market: '\u0633\u0648\u0642',
  religious: '\u062f\u064a\u0646\u064a',
  museum: '\u0645\u062a\u062d\u0641',
  viewpoint: '\u0645\u0637\u0644',
  history: '\u062a\u0627\u0631\u064a\u062e\u064a',
  culture: '\u062b\u0642\u0627\u0641\u064a',
  food: '\u0637\u0639\u0627\u0645',
  restaurant: '\u0645\u0637\u0639\u0645',
  hotel: '\u0641\u0646\u062f\u0642',
});

const featureLabels = Object.freeze({
  families: '\u0645\u0646\u0627\u0633\u0628 \u0644\u0644\u0639\u0627\u0626\u0644\u0627\u062a',
  children: '\u0645\u0646\u0627\u0633\u0628 \u0644\u0644\u0623\u0637\u0641\u0627\u0644',
  groups: '\u0645\u0646\u0627\u0633\u0628 \u0644\u0644\u0645\u062c\u0645\u0648\u0639\u0627\u062a',
  morning: '\u0645\u0646\u0627\u0633\u0628 \u0635\u0628\u0627\u062d\u0627\u064b',
  evening: '\u0645\u0646\u0627\u0633\u0628 \u0645\u0633\u0627\u0621\u064b',
  wheelchair: '\u0645\u0646\u0627\u0633\u0628 \u0644\u0644\u0643\u0631\u0627\u0633\u064a \u0627\u0644\u0645\u062a\u062d\u0631\u0643\u0629',
  nearbyJourney: '\u0642\u0631\u064a\u0628 \u0645\u0646 \u0645\u0633\u0627\u0631 \u0627\u0644\u0631\u062d\u0644\u0629',
});

const markerKinds = Object.freeze({
  religious: 'religious',
  market: 'market',
  history: 'historical',
  museum: 'cultural',
  culture: 'cultural',
  landmark: 'landmark',
  viewpoint: 'landmark',
  restaurant: 'food',
  hotel: 'hotel',
});

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function textForSearch(place) {
  return [
    place.slug,
    localizedValue(place.name, 'ar'),
    localizedValue(place.name, 'en'),
    localizedValue(place.description, 'ar'),
    localizedValue(place.description, 'en'),
    place.category,
    ...(place.categories || []),
    ...(place.interests || []),
  ].filter(Boolean).join(' ').toLocaleLowerCase();
}

export function toLeafletPosition(placeOrLocation) {
  const coordinates = Array.isArray(placeOrLocation)
    ? placeOrLocation
    : placeOrLocation?.location?.coordinates || placeOrLocation?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return null;
  const [longitude, latitude] = coordinates;
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) return null;
  return [latitude, longitude];
}

export function mapMarkerKind(place) {
  const categories = [place?.category, ...(place?.categories || [])];
  return categories.map(category => markerKinds[category]).find(Boolean) || 'landmark';
}

function journeyPositions(journey) {
  return (journey?.orderedStops || []).map(stop => toLeafletPosition(stop.location)).filter(Boolean);
}

function isNearJourney(place, positions) {
  const position = toLeafletPosition(place);
  if (!position || !positions.length) return false;
  return positions.some(([latitude, longitude]) => distanceMeters(
    { latitude: position[0], longitude: position[1] },
    { latitude, longitude },
  ) <= NEARBY_JOURNEY_METERS);
}

export function filterMapPlaces(places, { category = '', features = [], query = '', journey = null } = {}) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const routePositions = journeyPositions(journey);
  return (places || []).filter(place => {
    if (!toLeafletPosition(place)) return false;
    const categories = [place.category, ...(place.categories || [])];
    if (category && !categories.includes(category)) return false;
    if (normalizedQuery && !textForSearch(place).includes(normalizedQuery)) return false;
    return features.every(feature => (
      feature === 'nearbyJourney'
        ? isNearJourney(place, routePositions)
        : (place.features || []).includes(feature)
    ));
  });
}

function markerIcon(place, selected) {
  const kind = mapMarkerKind(place);
  return divIcon({
    className: selected ? 'map-place-marker map-place-marker--selected map-place-marker--' + kind : 'map-place-marker map-place-marker--' + kind,
    html: '<span aria-hidden="true"></span>',
    iconSize: selected ? [42, 42] : [34, 34],
    iconAnchor: selected ? [21, 21] : [17, 17],
    popupAnchor: [0, -19],
  });
}

function MapViewport({ positions, selectedPosition, currentPosition, fitKey }) {
  const map = useMap();
  useEffect(() => {
    const update = () => {
      map.invalidateSize();
      if (positions.length > 1) map.fitBounds(positions, { padding: [36, 36], maxZoom: 15 });
      else if (positions.length === 1) map.setView(positions[0], 15);
    };
    const frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [map, fitKey]);

  useEffect(() => {
    if (selectedPosition) map.flyTo(selectedPosition, Math.max(map.getZoom(), 15), { duration: 0.35 });
  }, [map, selectedPosition]);

  useEffect(() => {
    if (currentPosition) map.flyTo([currentPosition.latitude, currentPosition.longitude], Math.max(map.getZoom(), 15), { duration: 0.35 });
  }, [map, currentPosition]);
  return null;
}

function MapControls({ onLocate, locating, onFit }) {
  const map = useMap();
  return (
    <div className="map-controls" aria-label="Map controls">
      <button type="button" className="map-control pressable" onClick={() => map.zoomIn()} aria-label="Zoom in" title="Zoom in"><span>+</span></button>
      <button type="button" className="map-control pressable" onClick={() => map.zoomOut()} aria-label="Zoom out" title="Zoom out"><span>-</span></button>
      <button type="button" className="map-control pressable" onClick={onLocate} disabled={locating} aria-label="My location" title="My location"><LocateIcon /></button>
      <button type="button" className="map-control pressable" onClick={onFit} aria-label="Fit places" title="Fit places"><FitIcon /></button>
    </div>
  );
}

function PlacesLeafletMap({ places, selectedPlace, fitToken, currentPosition, onSelectPlace, onFit, onLocate, locating }) {
  const positions = useMemo(() => places.map(toLeafletPosition).filter(Boolean), [places]);
  const selectedPosition = toLeafletPosition(selectedPlace);
  const fitKey = places.map(place => place.id).join('|') + ':' + String(fitToken);
  return (
    <MapContainer center={positions[0] || JERUSALEM_CENTER} zoom={13} zoomControl={false} scrollWheelZoom className="map-screen__leaflet">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapViewport positions={positions} selectedPosition={selectedPosition} currentPosition={currentPosition} fitKey={fitKey} />
      <MapControls onLocate={onLocate} locating={locating} onFit={onFit} />
      {places.map(place => {
        const position = toLeafletPosition(place);
        if (!position) return null;
        const selected = String(selectedPlace?.id) === String(place.id);
        return (
          <Marker
            key={place.id}
            position={position}
            icon={markerIcon(place, selected)}
            eventHandlers={{ click: () => onSelectPlace(place) }}
          >
            <Popup className="map-marker-popup">
              <strong>{localizedValue(place.name, 'ar') || localizedValue(place.name, 'en') || place.slug}</strong>
              <span>{categoryLabels[place.category] || place.category}</span>
              <button type="button" onClick={() => onSelectPlace(place)}>{'\u0639\u0631\u0636 \u0627\u0644\u062a\u0641\u0627\u0635\u064a\u0644'}</button>
            </Popup>
          </Marker>
        );
      })}
      {currentPosition && (
        <Marker
          position={[currentPosition.latitude, currentPosition.longitude]}
          icon={divIcon({ className: 'map-user-marker', html: '<span aria-hidden="true"></span>', iconSize: [20, 20], iconAnchor: [10, 10] })}
          interactive={false}
        />
      )}
    </MapContainer>
  );
}

function placeAddress(place) {
  return localizedValue(place?.address, 'ar')
    || localizedValue(place?.address, 'en')
    || categoryLabels[place?.category]
    || '';
}

function addErrorMessage(error) {
  if (error?.code === 'PLACE_NOT_FOUND') return '\u0627\u0644\u0645\u0643\u0627\u0646 \u0644\u0645 \u064a\u0639\u062f \u0645\u062a\u0627\u062d\u0627\u064b.';
  if (error?.code === 'JOURNEY_ARCHIVED' || error?.code === 'JOURNEY_COMPLETED') return '\u0644\u0627 \u064a\u0645\u0643\u0646 \u062a\u0639\u062f\u064a\u0644 \u0647\u0630\u0647 \u0627\u0644\u0631\u062d\u0644\u0629.';
  return error?.message || '\u062a\u0639\u0630\u0631\u062a \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0643\u0627\u0646 \u0625\u0644\u0649 \u0627\u0644\u0631\u062d\u0644\u0629.';
}

export default function MapScreen({ currentJourney, onViewPlace, onAddPlace, onCreateJourney, onViewJourney, onNavigatePlace }) {
  const [catalog, setCatalog] = useState({ status: 'loading', places: [] });
  const [retryToken, setRetryToken] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [features, setFeatures] = useState([]);
  const [menu, setMenu] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [fitToken, setFitToken] = useState(0);
  const [currentPosition, setCurrentPosition] = useState(null);
  const [locationState, setLocationState] = useState({ status: 'idle', message: '' });
  const [addState, setAddState] = useState('idle');
  const [feedback, setFeedback] = useState(null);
  const [journeyChoices, setJourneyChoices] = useState(null);
  const [pendingPlace, setPendingPlace] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setCatalog(current => ({ ...current, status: 'loading' }));
    listPlaces({ map: true, published: true }, { signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) setCatalog({ status: 'ready', places: (response?.data || []).filter(place => place.mapVisibility !== false && toLeafletPosition(place)) });
      })
      .catch(error => {
        if (!controller.signal.aborted && error?.name !== 'AbortError') setCatalog({ status: 'error', places: [] });
      });
    return () => controller.abort();
  }, [retryToken]);

  const availableCategories = useMemo(() => unique(catalog.places.flatMap(place => [place.category, ...(place.categories || [])]))
    .filter(item => categoryLabels[item]), [catalog.places]);
  const availableFeatures = useMemo(() => {
    const fromPlaces = unique(catalog.places.flatMap(place => place.features || [])).filter(item => featureLabels[item]);
    return journeyPositions(currentJourney).length ? unique([...fromPlaces, 'nearbyJourney']) : fromPlaces;
  }, [catalog.places, currentJourney]);
  const visiblePlaces = useMemo(
    () => filterMapPlaces(catalog.places, { category, features, query, journey: currentJourney }),
    [catalog.places, category, features, query, currentJourney],
  );

  useEffect(() => {
    if (selectedPlace && !visiblePlaces.some(place => String(place.id) === String(selectedPlace.id))) setSelectedPlace(null);
  }, [selectedPlace, visiblePlaces]);

  useEffect(() => {
    setFitToken(token => token + 1);
  }, [category, features, query]);

  const selectPlace = place => {
    setSelectedPlace(place);
    setMenu(null);
    setFeedback(null);
    setAddState('idle');
  };

  const clearFilters = () => {
    setCategory('');
    setFeatures([]);
    setQuery('');
    setMenu(null);
  };

  const toggleFeature = feature => {
    setFeatures(current => current.includes(feature) ? current.filter(item => item !== feature) : [...current, feature]);
  };

  const locateUser = async () => {
    if (locationState.status === 'loading') return;
    setLocationState({ status: 'loading', message: '' });
    try {
      const position = await getCurrentLocation();
      setCurrentPosition(position);
      setLocationState({ status: 'ready', message: '' });
    } catch (error) {
      setLocationState({ status: 'error', message: error?.message || AR_LOCATION_ERROR });
    }
  };

  const addPlace = async (place, journeyId = null) => {
    if (!place || addState === 'saving') return;
    setAddState('saving');
    setFeedback(null);
    try {
      const result = await onAddPlace?.(place, journeyId);
      if (result?.requiresSelection) {
        setJourneyChoices(result.journeys || []);
        setPendingPlace(place);
        setAddState('idle');
        return;
      }
      if (result?.requiresCreate) {
        setPendingPlace(place);
        setAddState('idle');
        setFeedback({ type: 'create', message: '\u0623\u0646\u0634\u0626 \u0631\u062d\u0644\u0629 \u0642\u0628\u0644 \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0623\u0645\u0627\u0643\u0646.' });
        return;
      }
      if (!result?.journey) throw new Error();
      const duplicate = Boolean(result.alreadyAdded);
      setAddState(duplicate ? 'duplicate' : 'added');
      setFeedback({
        type: duplicate ? 'duplicate' : 'success',
        message: duplicate ? '\u0627\u0644\u0645\u0643\u0627\u0646 \u0645\u0636\u0627\u0641 \u0628\u0627\u0644\u0641\u0639\u0644 \u0625\u0644\u0649 \u0631\u062d\u0644\u062a\u0643.' : '\u062a\u0645\u062a \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0643\u0627\u0646 \u0625\u0644\u0649 \u0631\u062d\u0644\u062a\u0643.',
        showJourney: true,
      });
    } catch (error) {
      setAddState('error');
      setFeedback({ type: 'error', message: addErrorMessage(error), place });
    }
  };

  const chooseJourney = journey => {
    const place = pendingPlace;
    setJourneyChoices(null);
    setPendingPlace(null);
    if (place) void addPlace(place, journey.id);
  };

  return (
    <section className="map-screen" aria-labelledby="map-title" dir="rtl">
      <h1 id="map-title" className="sr-only">{'\u062e\u0631\u064a\u0637\u0629 \u0627\u0644\u0642\u062f\u0633'}</h1>
      {catalog.status === 'loading' && <MapState message={AR_LOADING} />}
      {catalog.status === 'error' && <MapState message={AR_LOAD_ERROR} error onRetry={() => setRetryToken(token => token + 1)} />}
      {catalog.status === 'ready' && (
        <>
          <PlacesLeafletMap
            places={visiblePlaces}
            selectedPlace={selectedPlace}
            fitToken={fitToken}
            currentPosition={currentPosition}
            locating={locationState.status === 'loading'}
            onSelectPlace={selectPlace}
            onFit={() => setFitToken(token => token + 1)}
            onLocate={() => void locateUser()}
          />
          <div className="map-screen__top">
            <div className="map-filter-controls">
              <button type="button" className={category ? 'map-filter-chip map-filter-chip--active pressable' : 'map-filter-chip pressable'} onClick={() => setMenu(menu === 'categories' ? null : 'categories')} aria-expanded={menu === 'categories'}>
                <FilterIcon />{category ? categoryLabels[category] : '\u0627\u0644\u0646\u0648\u0639'}<ChevronIcon />
              </button>
              <button type="button" className={features.length ? 'map-filter-chip map-filter-chip--active pressable' : 'map-filter-chip pressable'} onClick={() => setMenu(menu === 'features' ? null : 'features')} aria-expanded={menu === 'features'}>
                <TuneIcon />{'\u0627\u0644\u0645\u0645\u064a\u0632\u0627\u062a'}<ChevronIcon />
              </button>
              {(category || features.length || query) && <button type="button" className="map-clear-filters pressable" onClick={clearFilters}>{'\u0645\u0633\u062d \u0627\u0644\u0643\u0644'}</button>}
            </div>
            {menu === 'categories' && (
              <div className="map-filter-menu" role="menu" aria-label="Filter places by type">
                <button type="button" className={!category ? 'is-selected pressable' : 'pressable'} onClick={() => { setCategory(''); setMenu(null); }}>{'\u0627\u0644\u0643\u0644'}</button>
                {availableCategories.map(item => <button key={item} type="button" className={category === item ? 'is-selected pressable' : 'pressable'} onClick={() => { setCategory(item); setMenu(null); }}>{categoryLabels[item]}</button>)}
              </div>
            )}
            {menu === 'features' && (
              <div className="map-filter-menu map-filter-menu--features" role="menu" aria-label="Filter places by features">
                {availableFeatures.map(item => <button key={item} type="button" className={features.includes(item) ? 'is-selected pressable' : 'pressable'} onClick={() => toggleFeature(item)}>{featureLabels[item]}</button>)}
                {!availableFeatures.length && <p>{'\u0644\u0627 \u062a\u0648\u062c\u062f \u0645\u0645\u064a\u0632\u0627\u062a \u0645\u062a\u062d\u0642\u0642\u0629 \u0644\u0639\u0631\u0636\u0647\u0627.'}</p>}
              </div>
            )}
            <label className="map-search-box">
              <SearchIcon />
              <input value={query} onChange={event => setQuery(event.target.value)} type="search" placeholder={'\u0627\u0628\u062d\u062b \u0641\u064a \u0647\u0630\u0647 \u0627\u0644\u0645\u0646\u0637\u0642\u0629'} />
            </label>
            {query.trim() && visiblePlaces.length > 0 && (
              <div className="map-search-results" role="listbox">
                {visiblePlaces.slice(0, 5).map(place => (
                  <button key={place.id} type="button" className="pressable" onClick={() => selectPlace(place)}>
                    <strong>{localizedValue(place.name, 'ar') || localizedValue(place.name, 'en')}</strong>
                    <small>{categoryLabels[place.category] || place.category}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
          {locationState.status === 'error' && <p className="map-location-error" role="alert">{locationState.message || AR_LOCATION_ERROR}</p>}
          {visiblePlaces.length === 0 && <p className="map-empty-state" role="status">{AR_EMPTY}</p>}
          {selectedPlace && (
            <PlaceCard
              place={selectedPlace}
              addState={addState}
              feedback={feedback}
              onClose={() => setSelectedPlace(null)}
              onExplore={() => onViewPlace?.(selectedPlace)}
              onNavigate={() => onNavigatePlace?.(selectedPlace)}
              onAdd={() => void addPlace(selectedPlace)}
              onRetry={() => void addPlace(feedback?.place || selectedPlace)}
              onCreateJourney={onCreateJourney}
              onViewJourney={onViewJourney}
            />
          )}
        </>
      )}
      {journeyChoices && (
        <div className="map-journey-selector">
          <button type="button" className="map-journey-selector__backdrop" aria-label="Close journey selector" onClick={() => { setJourneyChoices(null); setPendingPlace(null); }} />
          <section className="map-journey-selector__panel" role="dialog" aria-modal="true" aria-labelledby="map-journey-title">
            <span className="sheet-handle" />
            <h2 id="map-journey-title">{'\u0627\u062e\u062a\u0631 \u0631\u062d\u0644\u0629'}</h2>
            <p>{'\u0627\u062e\u062a\u0631 \u0627\u0644\u0631\u062d\u0644\u0629 \u0627\u0644\u062a\u064a \u0633\u064a\u064f\u0636\u0627\u0641 \u0625\u0644\u064a\u0647\u0627 \u0627\u0644\u0645\u0643\u0627\u0646.'}</p>
            {journeyChoices.map(journey => (
              <button key={journey.id} type="button" className="map-journey-option pressable" onClick={() => chooseJourney(journey)}>
                <strong>{journey.title || '\u0631\u062d\u0644\u0629'}</strong>
                <small>{journey.stopsCount || 0} {'\u0645\u062d\u0637\u0629'}</small>
              </button>
            ))}
            <button type="button" className="sheet-cancel pressable" onClick={() => { setJourneyChoices(null); setPendingPlace(null); }}>{'\u0625\u0644\u063a\u0627\u0621'}</button>
          </section>
        </div>
      )}
    </section>
  );
}

function MapState({ message, error = false, onRetry }) {
  return (
    <div className={error ? 'map-screen__state map-screen__state--error' : 'map-screen__state'} role={error ? 'alert' : 'status'}>
      <p>{message}</p>
      {onRetry && <button type="button" className="map-retry pressable" onClick={onRetry}>{AR_RETRY}</button>}
    </div>
  );
}

function PlaceCard({ place, addState, feedback, onClose, onExplore, onNavigate, onAdd, onRetry, onCreateJourney, onViewJourney }) {
  const adding = addState === 'saving';
  const added = addState === 'added' || addState === 'duplicate';
  return (
    <article className="map-place-card">
      <button type="button" className="map-place-card__close pressable" onClick={onClose} aria-label="Close place card">x</button>
      {place.imageUrl && <img src={place.imageUrl} alt="" />}
      <div className="map-place-card__body">
        <small>{categoryLabels[place.category] || place.category}</small>
        <h2>{localizedValue(place.name, 'ar') || localizedValue(place.name, 'en') || place.slug}</h2>
        <p className="map-place-card__english">{localizedValue(place.name, 'en')}</p>
        <p>{localizedValue(place.description, 'ar') || localizedValue(place.description, 'en')}</p>
        {placeAddress(place) && <em><PinIcon />{placeAddress(place)}</em>}
        <div className="map-place-card__actions">
          <button type="button" className="map-action map-action--primary pressable" onClick={onExplore}>{'\u0627\u0633\u062a\u0643\u0634\u0641 \u0627\u0644\u0645\u0643\u0627\u0646'}</button>
          <button type="button" className="map-action pressable" onClick={onNavigate}>{'\u0627\u0644\u0627\u0646\u062a\u0642\u0627\u0644'}</button>
          <button type="button" className="map-action pressable" disabled={adding || added} onClick={onAdd}>
            {adding ? '\u062c\u0627\u0631\u064a \u0627\u0644\u0625\u0636\u0627\u0641\u0629...' : added ? '\u062a\u0645\u062a \u0627\u0644\u0625\u0636\u0627\u0641\u0629' : '\u0623\u0636\u0641 \u0625\u0644\u0649 \u0627\u0644\u0631\u062d\u0644\u0629'}
          </button>
        </div>
        {feedback && (
          <div className={feedback.type === 'error' ? 'map-add-feedback map-add-feedback--error' : 'map-add-feedback'} role={feedback.type === 'error' ? 'alert' : 'status'}>
            <span>{feedback.message}</span>
            {feedback.type === 'error' && <button type="button" className="pressable" onClick={onRetry}>{AR_RETRY}</button>}
            {feedback.type === 'create' && <button type="button" className="pressable" onClick={onCreateJourney}>{'\u0625\u0646\u0634\u0627\u0621 \u0631\u062d\u0644\u0629'}</button>}
            {feedback.showJourney && <button type="button" className="pressable" onClick={onViewJourney}>{'\u0639\u0631\u0636 \u0627\u0644\u0631\u062d\u0644\u0629'}</button>}
          </div>
        )}
      </div>
    </article>
  );
}

function SearchIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>;
}

function FilterIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>;
}

function TuneIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 17h16M8 7v4M16 13v4" /></svg>;
}

function ChevronIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>;
}

function LocateIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></svg>;
}

function FitIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M21 16v5h-5" /><path d="M3 8l6-5M21 8l-6-5M3 16l6 5M21 16l-6 5" /></svg>;
}

function PinIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="2" /></svg>;
}
