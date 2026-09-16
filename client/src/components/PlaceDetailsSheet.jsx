import { useEffect, useState } from 'react';
import { clearPlaceDetailsCache, loadPlaceDetails } from '../services/placeDetails.js';
import { decodeLegacyUnicode, localizedValue } from '../services/text.js';

export { clearPlaceDetailsCache };

const AR_ERROR = '\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u062a\u0641\u0627\u0635\u064a\u0644 \u0647\u0630\u0627 \u0627\u0644\u0645\u0643\u0627\u0646';
const AR_LOADING = '\u062c\u0627\u0631\u064a \u062a\u062d\u0645\u064a\u0644 \u062a\u0641\u0627\u0635\u064a\u0644 \u0627\u0644\u0645\u0643\u0627\u0646...';
const AR_EMPTY = '\u0644\u0627 \u062a\u062a\u0648\u0641\u0631 \u062a\u0641\u0627\u0635\u064a\u0644 \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0643\u0627\u0646.';
const AR_RETRY = '\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629';
const AR_HISTORY = '\u0646\u0628\u0630\u0629 \u062a\u0627\u0631\u064a\u062e\u064a\u0629';
const AR_SOURCES = '\u0627\u0644\u0645\u0635\u0627\u062f\u0631';
const AR_NAVIGATE = '\u0627\u0644\u0627\u0646\u062a\u0642\u0627\u0644 \u0625\u0644\u0649 \u0647\u0630\u0627 \u0627\u0644\u0645\u0643\u0627\u0646';
const AR_CLOSE = '\u0625\u063a\u0644\u0627\u0642';

function normalizePlaceId(value) {
  if (value == null) return '';
  return String(value);
}

function isMongoId(value) {
  return /^[a-f\d]{24}$/i.test(value);
}

function initialState(placeId) {
  return isMongoId(normalizePlaceId(placeId))
    ? { status: 'loading', loading: true, data: null, error: '' }
    : { status: 'error', loading: false, data: null, error: AR_ERROR };
}

export default function PlaceDetailsSheet({ placeId, initialPlace, onClose, onNavigate }) {
  const normalizedPlaceId = normalizePlaceId(placeId);
  const [retryToken, setRetryToken] = useState(0);
  const [state, setState] = useState(() => initialState(normalizedPlaceId));

  useEffect(() => {
    let disposed = false;
    const controller = new AbortController();
    const validId = isMongoId(normalizedPlaceId);

    if (!validId) {
      setState({ status: 'error', loading: false, data: null, error: AR_ERROR });
      return () => controller.abort();
    }

    setState({ status: 'loading', loading: true, data: null, error: '' });
    (async () => {
      try {
        const data = await loadPlaceDetails(normalizedPlaceId);
        if (!disposed) setState(data ? { status: 'success', loading: false, data, error: '' } : { status: 'empty', loading: false, data: null, error: '' });
      } catch (error) {
        if (!disposed) setState({ status: 'error', loading: false, data: null, error: AR_ERROR });
      } finally {
        if (!disposed) setState(current => ({ ...current, loading: false }));
      }
    })();

    return () => {
      disposed = true;
      controller.abort();
    };
  }, [normalizedPlaceId, retryToken]);

  const place = state.data;
  const arabicContent = place?.content?.find(content => content.language === 'ar') || null;
  const shortDescription = localizedValue(place?.description, 'ar') || decodeLegacyUnicode(arabicContent?.shortText) || '';
  const detailedDescription = localizedValue(place?.detailedDescription, 'ar') || decodeLegacyUnicode(arabicContent?.detailedText) || '';
  const sources = place?.sources || [];

  return (
    <div className="place-details-overlay">
      <div className="sheet-backdrop" aria-hidden="true" />
      <section className="place-details-sheet" role="dialog" aria-modal="true" aria-labelledby="place-details-title" dir="rtl">
        <span className="sheet-handle" />
        <button type="button" className="sheet-close pressable" onClick={onClose} aria-label="Close place details">×</button>
        {state.loading && <p className="place-details-state" aria-live="polite">{AR_LOADING}</p>}
        {!state.loading && state.status === 'empty' && <p className="place-details-state">{AR_EMPTY}</p>}
        {!state.loading && state.status === 'error' && (
          <div className="place-details-state place-details-state--error" role="alert">
            <p>{state.error || AR_ERROR}</p>
            <button type="button" className="place-details-retry pressable" onClick={() => setRetryToken(token => token + 1)}>{AR_RETRY}</button>
          </div>
        )}
        {!state.loading && state.status === 'success' && place && (
          <>
            <p className="stop-label">{place.category || 'place'}</p>
            <h2 id="place-details-title">{localizedValue(place.name, 'ar') || place.slug}</h2>
            <p className="place-details-short">{shortDescription || AR_EMPTY}</p>
            <div className="place-details-story">
              <h3>{AR_HISTORY}</h3>
              <p>{detailedDescription || AR_EMPTY}</p>
            </div>
            <div className="place-details-sources">
              <h3>{AR_SOURCES}</h3>
              {sources.length ? (
                <ul>
                  {sources.map(source => (
                    <li key={source.id || source.key}>
                      {source.url ? <a href={source.url} target="_blank" rel="noreferrer">{decodeLegacyUnicode(source.title)}</a> : decodeLegacyUnicode(source.title)}
                      {source.publisher && <small>{decodeLegacyUnicode(source.publisher)}</small>}
                    </li>
                  ))}
                </ul>
              ) : <p>{AR_EMPTY}</p>}
            </div>
            <div className="place-details-actions">
              <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => onNavigate?.(place)}>
                {AR_NAVIGATE}
              </button>
              <button type="button" className="sheet-cancel pressable" onClick={onClose}>{AR_CLOSE}</button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
