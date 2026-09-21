import { useEffect, useMemo, useState } from 'react';
import RouteMap from './components/RouteMap.jsx';
import { videosForPlace } from './data/videoLibrary.js';
import { loadPlaceDetails } from './services/placeDetails.js';
import { decodeLegacyUnicode, localizedValue } from './services/text.js';

const AR_ERROR = '\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u062a\u0641\u0627\u0635\u064a\u0644 \u0647\u0630\u0627 \u0627\u0644\u0645\u0643\u0627\u0646';
const AR_LOADING = '\u062c\u0627\u0631\u064a \u062a\u062d\u0645\u064a\u0644 \u062a\u0641\u0627\u0635\u064a\u0644 \u0627\u0644\u0645\u0643\u0627\u0646...';
const AR_EMPTY = '\u0644\u0627 \u062a\u062a\u0648\u0641\u0631 \u062a\u0641\u0627\u0635\u064a\u0644 \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0643\u0627\u0646.';
const AR_RETRY = '\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629';
const DETAILS_NOT_AVAILABLE = 'Details not available yet.';

export default function PlaceDetail({ placeId, initialPlace, preferredLanguage, onBack, onAddToJourney, onNavigate, onOpenVideo }) {
  const [request, setRequest] = useState(() => ({ status: placeId ? 'loading' : 'empty', place: null }));
  const [retryToken, setRetryToken] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [selectedAudioIndex, setSelectedAudioIndex] = useState(0);
  const [addState, setAddState] = useState('idle');
  const [addMessage, setAddMessage] = useState('');
  const [accessOpen, setAccessOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  useEffect(() => {
    let disposed = false;
    if (!placeId) {
      setRequest({ status: 'empty', place: null });
      return () => { disposed = true; };
    }
    setRequest({ status: 'loading', place: null });
    loadPlaceDetails(placeId)
      .then(place => {
        if (!disposed) setRequest(place ? { status: 'success', place } : { status: 'empty', place: null });
      })
      .catch(error => {
        if (!disposed && error?.name !== 'AbortError') {
          setRequest({ status: error?.status === 404 ? 'empty' : 'error', place: null });
        }
      });
    return () => { disposed = true; };
  }, [placeId, retryToken]);

  const place = request.place;
  const arabicContent = place?.content?.find(content => content.language === 'ar');
  const englishContent = place?.content?.find(content => content.language === 'en');
  const shortDescription = localizedValue(place?.description, 'ar') || decodeLegacyUnicode(arabicContent?.shortText) || '';
  const detailedDescription = localizedValue(place?.detailedDescription, 'ar') || decodeLegacyUnicode(arabicContent?.detailedText) || shortDescription;
  const whyVisit = localizedValue(place?.localTip, 'ar') || shortDescription;
  const nearbyTime = initialPlace?.distance || initialPlace?.duration || '';
  const sources = Array.isArray(place?.sources) ? place.sources : [];
  const audioTracks = useMemo(() => normalizeAudioTracks(place?.audioGuide), [place?.audioGuide]);
  const preferredAudioIndex = useMemo(() => {
    if (!audioTracks.length || !preferredLanguage) return 0;
    const index = audioTracks.findIndex(track => track.language === preferredLanguage);
    return index >= 0 ? index : 0;
  }, [audioTracks, preferredLanguage]);
  const audio = audioTracks[selectedAudioIndex] || audioTracks[0] || null;
  const relatedVideos = place?.slug ? videosForPlace(place.slug) : [];
  const isRestaurant = place?.placeType === 'restaurant';
  const isHotel = place?.placeType === 'hotel';
  const mapStop = useMemo(() => place ? [{
    placeId: place.id,
    slug: place.slug,
    name: place.name,
    description: place.description,
    location: place.location,
    category: place.category,
    placeType: place.placeType,
  }] : [], [place]);

  useEffect(() => {
    setSelectedAudioIndex(preferredAudioIndex);
  }, [place?.id, preferredAudioIndex]);
  const addToJourney = async () => {
    if (addState === 'saving' || addState === 'added' || addState === 'duplicate') return;
    if (addState === 'idle') {
      setAddState('confirm');
      setAddMessage('');
      return;
    }
    setAddState('saving');
    setAddMessage('');
    try {
      const result = await onAddToJourney?.(place);
      if (result?.requiresSelection) throw new Error('Choose a journey from Explore before adding this place.');
      if (result?.requiresCreate) throw new Error('Create a journey before adding this place.');
      if (!result?.journey) throw new Error('Could not add this place to your journey.');
      const duplicate = Boolean(result.alreadyAdded);
      setAddState(duplicate ? 'duplicate' : 'added');
      setAddMessage(duplicate ? 'This place is already in your journey.' : 'Added to your journey.');
    } catch (error) {
      setAddState('error');
      setAddMessage(error?.message || 'Could not add this place to your journey.');
    }
  };

  return (
    <section className="place-detail" aria-labelledby="place-title">
      {request.status === 'loading' && <StatePanel message={AR_LOADING} onBack={onBack} />}
      {request.status === 'empty' && <StatePanel message={<><span>{AR_EMPTY}</span><small>{DETAILS_NOT_AVAILABLE}</small></>} onBack={onBack} />}
      {request.status === 'error' && (
        <StatePanel message={AR_ERROR} onBack={onBack} error>
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => setRetryToken(token => token + 1)}>{AR_RETRY}</button>
        </StatePanel>
      )}
      {request.status === 'success' && place && (
        <>
          <header className="place-hero">
            {place.imageUrl && <img src={place.imageUrl} alt={localizedValue(place.name, 'en') || place.slug} />}
            <button type="button" className="place-back pressable" onClick={onBack} aria-label="Back to places">
              <BackIcon />
            </button>
            <span>{place.placeType || place.category || 'place'}</span>
            <div>
              <h1 id="place-title">{localizedValue(place.name, 'en') || place.slug}</h1>
              <p lang="ar">{localizedValue(place.name, 'ar') || localizedValue(place.name, 'en')}</p>
              <p><MetaIcon />{place.visitMinutes ? `${place.visitMinutes} min visit` : 'Visit time unavailable'}<MetaIcon />{nearbyTime ? `${nearbyTime} nearby` : 'Distance unavailable'}<MetaIcon />{place.stepFree === true ? 'Accessible route' : 'Access to verify'}</p>
            </div>
          </header>

          <div className="place-body">
            <Section label="Why visit">
              <p>{whyVisit || AR_EMPTY}</p>
            </Section>

            <Section label="Story">
              <p className={expanded ? 'place-story place-story--open' : 'place-story'}>
                {expanded ? detailedDescription : (detailedDescription || shortDescription || AR_EMPTY)}
              </p>
              {detailedDescription.length > 180 && (
                <button type="button" className="place-text-button pressable" onClick={() => setExpanded(value => !value)}>
                  {expanded ? 'Show less' : 'Read full story'}
                </button>
              )}
            </Section>

            {(isRestaurant || isHotel) && (
              <Section label={isRestaurant ? 'Restaurant details' : 'Hotel details'}>
                <div className="place-details-box place-service-details">
                  <DetailRow label="Address" value={localizedValue(place.address, 'en')} />
                  {isRestaurant && <DetailRow label="Cuisine" value={localizedValue(place.cuisineType, 'en')} />}
                  <DetailRow label="Opening hours" value={formatOpeningHours(place.openingHours)} />
                  <DetailRow label="Price range" value={place.priceRange} />
                  <DetailRow label="Rating" value={Number.isFinite(place.rating) ? `${place.rating}/5` : ''} />
                  <DetailRow label="Amenities" value={Array.isArray(place.amenities) ? place.amenities.join(', ') : ''} />
                  {place.phone && <DetailRow label="Phone" value={<a href={`tel:${place.phone}`}>{place.phone}</a>} />}
                  {place.websiteUrl && <DetailRow label="Website" value={<a href={place.websiteUrl} target="_blank" rel="noreferrer">Open website</a>} />}
                  {place.bookingUrl && <DetailRow label="Booking" value={<a href={place.bookingUrl} target="_blank" rel="noreferrer">Open booking</a>} />}
                </div>
              </Section>
            )}

            {audio && (
              <section className="place-audio" aria-label="Audio guide">
                <div className="place-audio__heading">
                  <span><AudioIcon /></span>
                  <div>
                    <strong>{decodeLegacyUnicode(audio.title || 'Audio guide')}</strong>
                    <em>{audio.language ? audio.language.toUpperCase() : 'Audio guide'}</em>
                  </div>
                </div>
                {audioTracks.length > 1 && (
                  <label className="place-audio__selector">
                    <span>Language</span>
                    <select value={selectedAudioIndex} onChange={event => setSelectedAudioIndex(Number(event.target.value))}>
                      {audioTracks.map((track, index) => (
                        <option key={`${track.audioUrl}-${index}`} value={index}>{track.language ? track.language.toUpperCase() : `Track ${index + 1}`}</option>
                      ))}
                    </select>
                  </label>
                )}
                <audio controls preload="metadata" src={audio.audioUrl}>
                  Your browser does not support audio playback.
                </audio>
              </section>
            )}

            {relatedVideos.length > 0 && (
              <Section label="Related story">
                {relatedVideos.map(video => (
                  <button key={video.id} type="button" className="place-related-video pressable" onClick={() => onOpenVideo?.(video)}>
                    <span><VideoIcon /></span>
                    <strong>{video.title}</strong>
                  </button>
                ))}
              </Section>
            )}
            <Section label="Accessibility">
              <button type="button" className="access-card pressable" onClick={() => setAccessOpen(value => !value)} aria-expanded={accessOpen}>
                <p><strong>{place.stepFree === true ? 'Step-free' : place.stepFree === false ? 'Steps possible' : 'Unverified'}</strong><strong>{place.wheelchairFriendly === true ? 'Wheelchair friendly' : 'Check entrance'}</strong></p>
                <span>{localizedValue(place.accessibilityNotes, 'en') || 'Access information is not fully verified.'}<ChevronIcon open={accessOpen} /></span>
              </button>
              {accessOpen && <div className="place-details-box"><p><b>Details</b><span>{localizedValue(place.accessibilityNotes, 'en') || 'Conditions can change on site.'}</span></p></div>}
            </Section>

            <Section label="Sources">
              <div className="place-source-list">
                {sources.length ? sources.map(source => (
                  <p key={source.id || source.key}>
                    <BookIcon />
                    <span>{source.url ? <a href={source.url} target="_blank" rel="noreferrer">{decodeLegacyUnicode(source.title)}</a> : decodeLegacyUnicode(source.title)}<small>{decodeLegacyUnicode(source.publisher || source.reference || '')}</small></span>
                    {source.dataMode === 'verified' && <em>Verified</em>}
                  </p>
                )) : <p>{AR_EMPTY}</p>}
              </div>
            </Section>
            {englishContent?.shortText && <p className="place-detail-english-note">{decodeLegacyUnicode(englishContent.shortText)}</p>}
          </div>

          <footer className="place-footer">
            {addState === 'confirm' && <p>Adds approximately {place.visitMinutes || 15} minutes to your current journey.</p>}
            {addMessage && <p className={addState === 'error' ? 'place-add-message place-add-message--error' : 'place-add-message'} role={addState === 'error' ? 'alert' : 'status'}>{addMessage}</p>}
            <div>
              <button
                type="button"
                className={addState === 'added' ? 'builder-continue builder-continue--success pressable' : 'builder-continue builder-continue--final pressable'}
                disabled={addState === 'saving' || addState === 'added' || addState === 'duplicate'}
                onClick={() => void addToJourney()}
              >
                {addState === 'idle' && 'Add to current journey'}
                {addState === 'saving' && 'Adding...'}
                {addState === 'confirm' && 'Confirm · add stop'}
                {addState === 'added' && 'Added to journey'}
                {addState === 'duplicate' && 'Already added'}
                {addState === 'error' && 'Retry add'}
              </button>
              <button type="button" className="place-map-button pressable" onClick={() => setMapOpen(true)} aria-label="View on map">
                <MapPinIcon />
              </button>
            </div>
          </footer>

          {mapOpen && (
            <div className="sheet-layer place-map-overlay">
              <button className="sheet-backdrop" type="button" aria-label="Close map" onClick={() => setMapOpen(false)} />
              <section className="place-map-sheet" role="dialog" aria-modal="true" aria-label="View on map">
                <span className="sheet-handle" />
                <h2>{localizedValue(place.name, 'en') || place.slug}</h2>
                <p>{localizedValue(place.name, 'ar') || place.category}</p>
                <RouteMap stops={mapStop} className="place-detail-map" showMarkerDetails={false} />
                <button type="button" className="sheet-cancel pressable" onClick={() => setMapOpen(false)}>Close</button>
                {onNavigate && <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => onNavigate(place)}>Navigate to this place</button>}
              </section>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function StatePanel({ message, onBack, error, children }) {
  return (
    <div className="place-detail-state-panel" role={error ? 'alert' : 'status'}>
      <button type="button" className="place-back place-back--light pressable" onClick={onBack} aria-label="Back to places"><BackIcon /></button>
      <p className={error ? 'place-details-state place-details-state--error' : 'place-details-state'}>{message}</p>
      {children}
    </div>
  );
}

function Section({ label, children }) {
  return <section className="place-section"><p className="stop-label">{label}</p>{children}</section>;
}

function DetailRow({ label, value }) {
  if (!value) return null;
  return <p><b>{label}</b><span>{value}</span></p>;
}

function formatOpeningHours(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') return Object.entries(value).map(([day, hours]) => `${day}: ${hours}`).join(', ');
  return '';
}

function normalizeAudioTracks(audioGuide) {
  if (!audioGuide) return [];
  const candidates = Array.isArray(audioGuide)
    ? audioGuide
    : Array.isArray(audioGuide.tracks)
      ? audioGuide.tracks
      : [audioGuide];
  return candidates
    .filter(track => track && typeof track === 'object' && typeof track.audioUrl === 'string' && track.audioUrl.trim())
    .map(track => ({
      audioUrl: track.audioUrl.trim(),
      title: typeof track.title === 'string' ? track.title : 'Audio guide',
      language: typeof track.language === 'string' && track.language.trim() ? track.language.trim().toLowerCase() : '',
    }));
}

function BackIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>;
}

function MetaIcon() {
  return <i aria-hidden="true" />;
}

function AudioIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M16 8a5 5 0 010 8" /></svg>;
}

function VideoIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h12a2 2 0 012 2v8a2 2 0 01-2 2H4z" /><path d="M18 10l4-2v8l-4-2" /></svg>;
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
