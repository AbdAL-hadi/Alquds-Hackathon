import { useEffect, useMemo, useRef, useState } from 'react';
import RouteMap from './components/RouteMap.jsx';
import { createGuideRoute, getGuideRoute, previewGuideRoute, publishGuideRoute, updateGuideRoute } from './guideRoutesApi.js';
import { buildGuideRoutePayload, routeFormFromData, validateRouteForm } from './guideRouteEditorLogic.js';
import { listPlaces } from './placesApi.js';
import { localizedValue } from './services/text.js';

const LANGUAGES = [
  ['ar', 'Arabic'],
  ['en', 'English'],
];

function placeTitle(place) {
  return localizedValue(place?.name, 'en') || localizedValue(place?.name, 'ar') || place?.slug || 'Unknown place';
}

function placeMeta(place) {
  return [place?.category, place?.placeType, localizedValue(place?.address, 'en')].filter(Boolean).join(' - ');
}

function routeStopsForMap(stops, placesById) {
  return stops.map((stop, index) => {
    const place = placesById.get(String(stop.placeId));
    return place ? {
      placeId: place.id,
      slug: place.slug,
      name: place.name,
      description: place.description,
      location: place.location,
      category: place.category,
      placeType: place.placeType,
      stopNumber: index + 1,
    } : null;
  }).filter(Boolean);
}

export default function GuideRouteEditor({
  routeId: initialRouteId = null,
  currentUser,
  onBack,
  initialRoute = null,
  initialPlaces = null,
}) {
  const [routeId, setRouteId] = useState(initialRouteId || initialRoute?.id || null);
  const [loadedRoute, setLoadedRoute] = useState(initialRoute);
  const [form, setForm] = useState(() => routeFormFromData(initialRoute));
  const [places, setPlaces] = useState(initialPlaces || []);
  const [status, setStatus] = useState(initialRoute || !initialRouteId ? 'ready' : 'loading');
  const [placesStatus, setPlacesStatus] = useState(initialPlaces ? 'ready' : 'loading');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [dirty, setDirty] = useState(false);
  const [previewStale, setPreviewStale] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [selector, setSelector] = useState(null);
  const [placeSearch, setPlaceSearch] = useState('');
  const [confirmLeave, setConfirmLeave] = useState(false);
  const routeActionRef = useRef(null);

  const archived = loadedRoute?.status === 'archived';
  const verified = currentUser?.guideProfile?.verificationStatus === 'verified';
  const placesById = useMemo(() => new Map(places.map(place => [String(place.id), place])), [places]);
  const stopIds = useMemo(() => new Set(form.stops.map(stop => String(stop.placeId))), [form.stops]);
  const selectedMeetingPlace = placesById.get(String(form.meetingPlaceId));
  const mapStops = useMemo(() => routeStopsForMap(form.stops, placesById), [form.stops, placesById]);
  const hasPreview = Boolean(loadedRoute?.geometry && !previewStale);
  const title = archived ? 'Route Details' : routeId ? 'Edit Route' : 'Create Route';

  useEffect(() => {
    const controller = new AbortController();
    listPlaces({ published: true }, { signal: controller.signal })
      .then(response => {
        if (!controller.signal.aborted) {
          setPlaces(response.data || []);
          setPlacesStatus('ready');
        }
      })
      .catch(requestError => {
        if (!controller.signal.aborted && requestError?.name !== 'AbortError') setPlacesStatus('error');
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!initialRouteId || initialRoute) return;
    const controller = new AbortController();
    setStatus('loading');
    getGuideRoute(initialRouteId, { signal: controller.signal })
      .then(response => {
        if (controller.signal.aborted) return;
        setLoadedRoute(response.data);
        setForm(routeFormFromData(response.data));
        setStatus('ready');
      })
      .catch(requestError => {
        if (!controller.signal.aborted && requestError?.name !== 'AbortError') {
          setError(requestError.message || 'Could not load this route.');
          setStatus('error');
        }
      });
    return () => controller.abort();
  }, [initialRouteId, initialRoute]);

  const updateForm = (patch, { stale = false } = {}) => {
    if (archived) return;
    setForm(current => ({ ...current, ...patch }));
    setDirty(true);
    setFeedback('');
    if (stale && loadedRoute?.geometry) setPreviewStale(true);
  };

  const setStop = (index, patch) => updateForm({
    stops: form.stops.map((stop, stopIndex) => (stopIndex === index ? { ...stop, ...patch } : stop)),
  });

  const removeStop = index => updateForm({ stops: form.stops.filter((_, stopIndex) => stopIndex !== index) }, { stale: true });

  const moveStop = (index, direction) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= form.stops.length) return;
    const next = [...form.stops];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    updateForm({ stops: next }, { stale: true });
  };

  const addStop = placeId => {
    if (stopIds.has(String(placeId)) || form.stops.length >= 12) return;
    updateForm({ stops: [...form.stops, { placeId: String(placeId), guideNotes: '' }] }, { stale: true });
    setSelector(null);
  };

  const chooseMeetingPlace = placeId => {
    updateForm({ meetingPointMode: 'place', meetingPlaceId: String(placeId) }, { stale: true });
    setSelector(null);
  };

  const saveDraft = async ({ nested = false } = {}) => {
    if (!nested && routeActionRef.current) return null;
    if (!nested) routeActionRef.current = 'save';
    const errors = validateRouteForm(form, 'draft');
    setFieldErrors(errors);
    setError('');
    if (Object.keys(errors).length) {
      if (!nested) routeActionRef.current = null;
      return null;
    }
    setSaving(true);
    try {
      const payload = buildGuideRoutePayload(form);
      const response = routeId
        ? await updateGuideRoute(routeId, payload)
        : await createGuideRoute(payload);
      setRouteId(response.data.id);
      setLoadedRoute(response.data);
      setForm(routeFormFromData(response.data));
      setDirty(false);
      setPreviewStale(false);
      setFeedback('Draft saved.');
      return response.data;
    } catch (requestError) {
      setError(requestError.message || 'Could not save this route.');
      return null;
    } finally {
      setSaving(false);
      if (!nested) routeActionRef.current = null;
    }
  };

  const previewRoute = async () => {
    if (routeActionRef.current) return;
    routeActionRef.current = 'preview';
    const errors = validateRouteForm(form, 'preview');
    setFieldErrors(errors);
    setError('');
    if (Object.keys(errors).length) {
      routeActionRef.current = null;
      return;
    }
    setPreviewing(true);
    try {
      const saved = dirty || !routeId ? await saveDraft({ nested: true }) : loadedRoute;
      if (!saved?.id) return;
      const response = await previewGuideRoute(saved.id);
      setLoadedRoute(response.data);
      setForm(routeFormFromData(response.data));
      setDirty(false);
      setPreviewStale(false);
      setFeedback('Preview updated.');
    } catch (requestError) {
      setError(requestError.message || 'Could not preview this route.');
    } finally {
      setPreviewing(false);
      routeActionRef.current = null;
    }
  };

  const publishRoute = async () => {
    if (routeActionRef.current) return;
    if (!verified) {
      setError('Publishing is available to verified guides.');
      return;
    }
    routeActionRef.current = 'publish';
    const errors = validateRouteForm(form, 'publish');
    setFieldErrors(errors);
    setError('');
    if (Object.keys(errors).length) {
      routeActionRef.current = null;
      return;
    }
    setPublishing(true);
    try {
      const saved = dirty || !routeId ? await saveDraft({ nested: true }) : loadedRoute;
      if (!saved?.id) return;
      const response = await publishGuideRoute(saved.id);
      setLoadedRoute(response.data);
      setForm(routeFormFromData(response.data));
      setDirty(false);
      setPreviewStale(false);
      setFeedback('Route published.');
    } catch (requestError) {
      setError(requestError.message || 'Could not publish this route.');
    } finally {
      setPublishing(false);
      routeActionRef.current = null;
    }
  };

  const requestBack = () => {
    if (dirty && !archived) setConfirmLeave(true);
    else onBack?.();
  };

  if (status === 'loading') {
    return <section className="guide-route-editor"><p className="guide-editor-state" role="status">Loading route...</p></section>;
  }

  if (status === 'error') {
    return (
      <section className="guide-route-editor">
        <button type="button" className="guide-editor-back pressable" onClick={onBack}>Back</button>
        <div className="guide-editor-state" role="alert">{error || 'Could not load this route.'}</div>
      </section>
    );
  }

  return (
    <section className="guide-route-editor" aria-labelledby="guide-route-editor-title">
      <header className="guide-editor-header">
        <button type="button" className="guide-editor-back pressable" onClick={requestBack}>Back</button>
        <p className="stop-label">Guide Route</p>
        <h1 id="guide-route-editor-title">{title}</h1>
        {loadedRoute?.status && <span className="guide-editor-status">{loadedRoute.status}</span>}
      </header>

      {archived && <p className="guide-editor-notice" role="status">Archived routes are view only.</p>}
      {feedback && <p className="guide-editor-success" role="status">{feedback}</p>}
      {error && <p className="guide-inline-error" role="alert">{error}</p>}

      <section className="guide-editor-section" aria-labelledby="route-details-title">
        <h2 id="route-details-title">Route Details</h2>
        <label className="guide-field">
          <span>Title</span>
          <input value={form.title} disabled={archived} onChange={event => updateForm({ title: event.target.value })} />
          {fieldErrors.title && <small role="alert">{fieldErrors.title}</small>}
        </label>
        <label className="guide-field">
          <span>Description</span>
          <textarea value={form.description} disabled={archived} rows="3" onChange={event => updateForm({ description: event.target.value })} />
        </label>
        <div className="guide-control-row" role="group" aria-label="Languages">
          {LANGUAGES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              className="pressable"
              disabled={archived}
              aria-pressed={form.languages.includes(id)}
              onClick={() => updateForm({
                languages: form.languages.includes(id) ? form.languages.filter(item => item !== id) : [...form.languages, id],
              })}
            >
              {label}
            </button>
          ))}
        </div>
        {fieldErrors.languages && <p className="guide-field-error" role="alert">{fieldErrors.languages}</p>}
        <div className="guide-control-row" role="group" aria-label="Visibility">
          {['private', 'public'].map(id => (
            <button key={id} type="button" className="pressable" disabled={archived} aria-pressed={form.visibility === id} onClick={() => updateForm({ visibility: id })}>
              {id === 'private' ? 'Private' : 'Public'}
            </button>
          ))}
        </div>
      </section>

      <section className="guide-editor-section" aria-labelledby="meeting-point-title">
        <h2 id="meeting-point-title">Meeting Point</h2>
        <div className="guide-control-row" role="group" aria-label="Meeting point mode">
          <button type="button" className="pressable" disabled={archived} aria-pressed={form.meetingPointMode === 'place'} onClick={() => updateForm({ meetingPointMode: 'place' }, { stale: true })}>Existing Place</button>
          <button type="button" className="pressable" disabled={archived} aria-pressed={form.meetingPointMode === 'custom'} onClick={() => updateForm({ meetingPointMode: 'custom' }, { stale: true })}>Custom Point</button>
        </div>
        {form.meetingPointMode === 'place' ? (
          <div className="guide-selected-place">
            <strong>{selectedMeetingPlace ? placeTitle(selectedMeetingPlace) : 'No meeting place selected'}</strong>
            {selectedMeetingPlace && <span>{placeMeta(selectedMeetingPlace)}</span>}
            {!archived && <button type="button" className="pressable" onClick={() => setSelector('meeting')}>Choose Place</button>}
          </div>
        ) : (
          <div className="guide-coordinate-grid">
            <label className="guide-field"><span>Name</span><input value={form.customMeetingName} disabled={archived} onChange={event => updateForm({ customMeetingName: event.target.value }, { stale: true })} /></label>
            <label className="guide-field"><span>Longitude</span><input inputMode="decimal" value={form.customMeetingLng} disabled={archived} onChange={event => updateForm({ customMeetingLng: event.target.value }, { stale: true })} /></label>
            <label className="guide-field"><span>Latitude</span><input inputMode="decimal" value={form.customMeetingLat} disabled={archived} onChange={event => updateForm({ customMeetingLat: event.target.value }, { stale: true })} /></label>
          </div>
        )}
        {fieldErrors.meetingPoint && <p className="guide-field-error" role="alert">{fieldErrors.meetingPoint}</p>}
      </section>

      <section className="guide-editor-section" aria-labelledby="route-stops-title">
        <div className="guide-section-heading">
          <h2 id="route-stops-title">Route Stops</h2>
          {!archived && (
            <button type="button" className="pressable" disabled={form.stops.length >= 12} onClick={() => setSelector('stop')}>
              Add Place
            </button>
          )}
        </div>
        {form.stops.length >= 12 && <p className="guide-editor-note">Maximum 12 stops.</p>}
        {fieldErrors.stops && <p className="guide-field-error" role="alert">{fieldErrors.stops}</p>}
        <ol className="guide-stop-list">
          {form.stops.map((stop, index) => {
            const place = placesById.get(String(stop.placeId));
            return (
              <li key={`${stop.placeId}-${index}`} className="guide-stop-row">
                <span className="guide-stop-number">{index + 1}</span>
                <div>
                  <strong>{place ? placeTitle(place) : stop.placeId}</strong>
                  {place && <span>{placeMeta(place)}</span>}
                  <label className="guide-field guide-field--notes">
                    <span>Guide notes</span>
                    <textarea value={stop.guideNotes} disabled={archived} rows="2" onChange={event => setStop(index, { guideNotes: event.target.value })} />
                  </label>
                </div>
                {!archived && (
                  <div className="guide-stop-actions">
                    <button type="button" className="pressable" aria-label={`Move stop ${index + 1} up`} disabled={index === 0} onClick={() => moveStop(index, -1)}>Up</button>
                    <button type="button" className="pressable" aria-label={`Move stop ${index + 1} down`} disabled={index === form.stops.length - 1} onClick={() => moveStop(index, 1)}>Down</button>
                    <button type="button" className="pressable" aria-label={`Remove stop ${index + 1}`} onClick={() => removeStop(index)}>Remove</button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {!form.stops.length && <p className="guide-editor-note">Add places from the existing QudsPath place catalog.</p>}
      </section>

      <section className="guide-editor-section" aria-labelledby="map-preview-title">
        <div className="guide-section-heading">
          <h2 id="map-preview-title">Map Preview</h2>
          {previewStale && <span className="guide-preview-stale">Preview needs updating</span>}
        </div>
        {hasPreview ? (
          <>
            <RouteMap geometry={loadedRoute.geometry} stops={mapStops} routeSource={loadedRoute.routeSource} className="guide-editor-map" showMarkerDetails={false} />
            <dl className="guide-preview-metrics">
              <div><dt>Distance</dt><dd>{((loadedRoute.distanceMeters || 0) / 1000).toFixed(1)} km</dd></div>
              <div><dt>Estimated duration</dt><dd>{Math.round((loadedRoute.durationSeconds || 0) / 60)} min</dd></div>
            </dl>
          </>
        ) : (
          <div className="guide-editor-map-placeholder">
            <strong>{previewStale ? 'Preview needs updating' : 'No route preview yet'}</strong>
            <span>{mapStops.length ? `${mapStops.length} stop markers ready.` : 'Add at least 2 stops to preview the route.'}</span>
          </div>
        )}
      </section>

      {!archived && (
        <footer className="guide-editor-actions">
          <button type="button" className="updated-secondary pressable" disabled={saving || previewing || publishing} onClick={() => void saveDraft()}>{saving ? 'Saving...' : 'Save Draft'}</button>
          <button type="button" className="updated-secondary pressable" disabled={saving || previewing || publishing} onClick={() => void previewRoute()}>{previewing ? 'Previewing...' : 'Preview Route'}</button>
          <button type="button" className="builder-continue builder-continue--final pressable" disabled={saving || previewing || publishing || !verified} onClick={() => void publishRoute()}>{publishing ? 'Publishing...' : 'Publish'}</button>
          {!verified && <p>Publishing is available to verified guides.</p>}
        </footer>
      )}

      {selector && (
        <PlaceSelector
          mode={selector}
          places={places}
          placesStatus={placesStatus}
          search={placeSearch}
          setSearch={setPlaceSearch}
          stopIds={stopIds}
          onClose={() => setSelector(null)}
          onSelect={selector === 'meeting' ? chooseMeetingPlace : addStop}
        />
      )}

      {confirmLeave && (
        <div className="journey-confirm-overlay" role="presentation">
          <button type="button" className="journey-confirm-backdrop" aria-label="Stay on route editor" onClick={() => setConfirmLeave(false)} />
          <section className="journey-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="leave-guide-route-title">
            <h2 id="leave-guide-route-title">Leave without saving?</h2>
            <p>Your current route edits have not been saved.</p>
            <div className="journey-confirm-actions">
              <button type="button" className="updated-secondary pressable" onClick={onBack}>Leave</button>
              <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => setConfirmLeave(false)}>Keep Editing</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

function PlaceSelector({ mode, places, placesStatus, search, setSearch, stopIds, onClose, onSelect }) {
  const visible = places.filter(place => {
    const haystack = [placeTitle(place), localizedValue(place.name, 'ar'), place.slug, place.category, place.placeType].join(' ').toLowerCase();
    return haystack.includes(search.trim().toLowerCase());
  });
  return (
    <div className="explore-modal-layer">
      <button type="button" className="explore-modal-backdrop" onClick={onClose} aria-label="Close place selector" />
      <section className="guide-place-selector" role="dialog" aria-modal="true" aria-labelledby="guide-place-selector-title">
        <span className="sheet-handle" />
        <h2 id="guide-place-selector-title">{mode === 'meeting' ? 'Choose Meeting Place' : 'Add Place'}</h2>
        <label className="search-box">
          <input value={search} onChange={event => setSearch(event.target.value)} type="search" placeholder="Search places" />
        </label>
        {placesStatus === 'loading' && <p className="empty-note" role="status">Loading places...</p>}
        {placesStatus === 'error' && <p className="empty-note" role="alert">Could not load places.</p>}
        <div className="guide-place-options">
          {visible.map(place => {
            const alreadyAdded = mode === 'stop' && stopIds.has(String(place.id));
            return (
              <button key={place.id} type="button" className="guide-place-option pressable" disabled={alreadyAdded} onClick={() => onSelect(place.id)}>
                <span><strong>{placeTitle(place)}</strong><small>{placeMeta(place)}</small></span>
                <span>{alreadyAdded ? 'Already added' : 'Select'}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className="sheet-cancel pressable" onClick={onClose}>Cancel</button>
      </section>
    </div>
  );
}
