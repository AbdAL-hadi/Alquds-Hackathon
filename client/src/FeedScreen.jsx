import { useEffect, useState } from 'react';
import { createFeedPost, deleteFeedPost, getFeed } from './feedApi.js';
import ExploreScreen from './ExploreScreen.jsx';
import { decodeLegacyUnicode, localizedValue } from './services/text.js';

const FEED_LIMIT = 10;
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const AR_AUTH_REQUIRED = '\u064a\u062c\u0628 \u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644 \u0623\u0648 \u0625\u0646\u0634\u0627\u0621 \u062d\u0633\u0627\u0628 \u0644\u0645\u0634\u0627\u0631\u0643\u0629 \u0635\u0648\u0631\u0643.';
const AR_GENERIC_ERROR = '\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0645\u0646\u0634\u0648\u0631\u0627\u062a.';
const AR_RETRY = '\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629';
const AR_FEED_SUBTITLE = '\u0635\u0648\u0631 \u0645\u0646 \u0631\u062d\u0644\u0627\u062a \u0627\u0644\u0642\u062f\u0633';
const AR_EXPLORE_SUBTITLE = '\u0627\u0643\u062a\u0634\u0641 \u0623\u0645\u0627\u0643\u0646 \u0648\u0642\u0635\u0635 \u0627\u0644\u0642\u062f\u0633';
const AR_COMMUNITY = '\u0627\u0644\u0645\u062c\u062a\u0645\u0639';
const AR_NEW_PHOTO = '\u0635\u0648\u0631\u0629 \u062c\u062f\u064a\u062f\u0629';
const AR_LOGIN = '\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644';
const AR_CLOSE = '\u0625\u063a\u0644\u0627\u0642';
const AR_LOADING = '\u062c\u0627\u0631\u064d \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0635\u0648\u0631...';
const AR_EMPTY_TITLE = '\u0644\u0627 \u062a\u0648\u062c\u062f \u0635\u0648\u0631 \u0645\u0646\u0634\u0648\u0631\u0629 \u0628\u0639\u062f.';
const AR_EMPTY_COPY = '\u0643\u0646 \u0623\u0648\u0644 \u0645\u0646 \u064a\u0634\u0627\u0631\u0643 \u0644\u062d\u0638\u0629 \u0645\u0646 \u0631\u062d\u0644\u062a\u0647.';
const AR_SHARE_PHOTO = '\u0645\u0634\u0627\u0631\u0643\u0629 \u0635\u0648\u0631\u0629';
const AR_LOADING_MORE = '\u062c\u0627\u0631\u064d \u0627\u0644\u062a\u062d\u0645\u064a\u0644...';
const AR_LOAD_MORE = '\u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0645\u0632\u064a\u062f';
const AR_POST_ALT = '\u0635\u0648\u0631\u0629 \u0645\u0646 \u0631\u062d\u0644\u0629 \u0641\u064a \u0627\u0644\u0642\u062f\u0633';
const AR_DELETE_LOADING = '\u062c\u0627\u0631\u064d \u0627\u0644\u062d\u0630\u0641...';
const AR_DELETE = '\u062d\u0630\u0641';
const AR_UPLOAD_SUCCESS = '\u062a\u0645 \u0646\u0634\u0631 \u0627\u0644\u0635\u0648\u0631\u0629 \u0628\u0646\u062c\u0627\u062d';
const AR_DONE = '\u062a\u0645';
const AR_UPLOAD_TITLE = '\u0645\u0634\u0627\u0631\u0643\u0629 \u0635\u0648\u0631\u0629';
const AR_CHOOSE_PHOTO = '\u0627\u062e\u062a\u0631 \u0635\u0648\u0631\u0629 \u0645\u0646 \u062c\u0647\u0627\u0632\u0643';
const AR_PREVIEW = '\u0645\u0639\u0627\u064a\u0646\u0629 \u0627\u0644\u0635\u0648\u0631\u0629';
const AR_OPTIONAL_CAPTION = '\u062a\u0639\u0644\u064a\u0642 \u0627\u062e\u062a\u064a\u0627\u0631\u064a';
const AR_CAPTION_PLACEHOLDER = '\u0627\u0643\u062a\u0628 \u062a\u0639\u0644\u064a\u0642\u064b\u0627 \u0639\u0646 \u0647\u0630\u0647 \u0627\u0644\u0644\u062d\u0638\u0629';
const AR_RELATED_JOURNEY = '\u0627\u0644\u0631\u062d\u0644\u0629 \u0627\u0644\u0645\u0631\u062a\u0628\u0637\u0629';
const AR_NO_JOURNEY = '\u0628\u062f\u0648\u0646 \u0631\u062d\u0644\u0629';
const AR_CURRENT_JOURNEY = '\u0627\u0644\u0631\u062d\u0644\u0629 \u0627\u0644\u062d\u0627\u0644\u064a\u0629';
const AR_RELATED_PLACE = '\u0627\u0644\u0645\u0643\u0627\u0646 \u0627\u0644\u0645\u0631\u062a\u0628\u0637';
const AR_NO_PLACE = '\u0628\u062f\u0648\u0646 \u0645\u0643\u0627\u0646';
const AR_UPLOAD_PROGRESS = '\u062c\u0627\u0631\u064d \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629...';
const AR_PUBLISH = '\u0646\u0634\u0631 \u0627\u0644\u0635\u0648\u0631\u0629';
const AR_CANCEL = '\u0625\u0644\u063a\u0627\u0621';

function imageError(error) {
  if (error?.code === 'MEDIA_STORAGE_NOT_CONFIGURED') return '\u062a\u062e\u0632\u064a\u0646 \u0627\u0644\u0635\u0648\u0631 \u063a\u064a\u0631 \u0645\u0647\u064a\u0623 \u062d\u0627\u0644\u064a\u0627\u064b.';
  if (error?.code === 'FILE_TOO_LARGE') return '\u064a\u062c\u0628 \u0623\u0644\u0627 \u062a\u062a\u062c\u0627\u0648\u0632 \u0627\u0644\u0635\u0648\u0631\u0629 5 \u0645\u064a\u062c\u0627\u0628\u0627\u064a\u062a.';
  if (error?.code === 'INVALID_IMAGE_TYPE') return '\u0627\u062e\u062a\u0631 \u0635\u0648\u0631\u0629 JPEG \u0623\u0648 PNG \u0623\u0648 WebP.';
  return '\u062a\u0639\u0630\u0631 \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629. \u062d\u0627\u0648\u0644 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649.';
}

function formatDate(value) {
  if (!value) return '';
  try {
    return new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
  } catch {
    return '';
  }
}

export default function FeedScreen({ currentUser, currentJourney, journeySummaries, onRequireAuth, onViewPlace, onAddPlace, onCreateJourney, onViewJourney, initialMode = 'feed', exploreFilter = 'All', openUpload = false, onUploadOpenHandled }) {
  const [mode, setMode] = useState(initialMode);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [authPrompt, setAuthPrompt] = useState(false);
  const [deleteId, setDeleteId] = useState('');

  const loadPage = async (nextPage, { signal, append = false } = {}) => {
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError('');
    try {
      const response = await getFeed(nextPage, FEED_LIMIT, { signal });
      setPosts(current => append ? [...current, ...(response.data || [])] : (response.data || []));
      setPage(nextPage);
      setHasMore(Boolean(response.meta?.hasMore));
    } catch (requestError) {
      if (requestError?.name !== 'AbortError') setError(AR_GENERIC_ERROR);
    } finally {
      if (append) setLoadingMore(false);
      else setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void loadPage(1, { signal: controller.signal });
    return () => controller.abort();
  }, []);

  useEffect(() => setMode(initialMode), [initialMode]);

  useEffect(() => {
    if (!openUpload) return;
    setMode('feed');
    setUploadOpen(true);
    onUploadOpenHandled?.();
  }, [openUpload]);

  const handleUploaded = post => {
    if (post) setPosts(current => [post, ...current]);
  };

  const openUploader = () => {
    if (!currentUser) return setAuthPrompt(true);
    return setUploadOpen(true);
  };

  const handleDelete = async postId => {
    if (deleteId) return;
    setDeleteId(postId);
    setError('');
    try {
      await deleteFeedPost(postId);
      setPosts(current => current.filter(post => post.id !== postId));
    } catch {
      setError('\u062a\u0639\u0630\u0631 \u062d\u0630\u0641 \u0627\u0644\u0645\u0646\u0634\u0648\u0631.');
    } finally {
      setDeleteId('');
    }
  };

  return (
    <section className="feed-screen" aria-labelledby="feed-title" dir="rtl">
      <header className="feed-header">
        <div>
          <p className="stop-label">QudsPath</p>
          <h1 id="feed-title">{mode === 'explore' ? 'Explore' : 'Feed'}</h1>
          <p>{mode === 'explore' ? AR_EXPLORE_SUBTITLE : AR_FEED_SUBTITLE}</p>
        </div>
        {mode === 'feed' && (
          <button type="button" className="feed-upload-button pressable" onClick={openUploader} aria-label={AR_NEW_PHOTO}>
            <UploadIcon />
            <span>{AR_NEW_PHOTO}</span>
          </button>
        )}
      </header>

      <div className="feed-mode-switch" role="tablist" aria-label="Feed sections">
        <button type="button" className="pressable" role="tab" aria-selected={mode === 'feed'} onClick={() => setMode('feed')}>{AR_COMMUNITY}</button>
        <button type="button" className="pressable" role="tab" aria-selected={mode === 'explore'} onClick={() => setMode('explore')}>Explore</button>
      </div>

      {mode === 'explore' ? (
        <div className="feed-explore" dir="ltr">
          <ExploreScreen
            currentJourney={currentJourney}
            journeySummaries={journeySummaries}
            onViewPlace={onViewPlace}
            onAddPlace={onAddPlace}
            onCreateJourney={onCreateJourney}
            onViewJourney={onViewJourney}
            initialFilter={exploreFilter}
          />
        </div>
      ) : (
        <>
          {authPrompt && <div className="feed-auth-note" role="alert"><span>{AR_AUTH_REQUIRED}</span><button type="button" className="pressable" onClick={onRequireAuth}>{AR_LOGIN}</button><button type="button" className="pressable" onClick={() => setAuthPrompt(false)} aria-label={AR_CLOSE}>×</button></div>}
          {error && <div className="feed-error" role="alert"><span>{error}</span><button type="button" className="pressable" onClick={() => loadPage(1)}>{AR_RETRY}</button></div>}
          {loading && <p className="feed-state" role="status">{AR_LOADING}</p>}
          {!loading && !error && !posts.length && (
            <div className="feed-empty-state"><strong>{AR_EMPTY_TITLE}</strong><span>{AR_EMPTY_COPY}</span><button type="button" className="builder-continue builder-continue--final pressable" onClick={openUploader}>{AR_SHARE_PHOTO}</button></div>
          )}
          {!loading && posts.length > 0 && (
            <div className="feed-list">
              {posts.map(post => <FeedPostCard key={post.id} post={post} deleting={deleteId === post.id} onDelete={handleDelete} />)}
              {hasMore && <button type="button" className="feed-load-more pressable" disabled={loadingMore} onClick={() => loadPage(page + 1, { append: true })}>{loadingMore ? AR_LOADING_MORE : AR_LOAD_MORE}</button>}
            </div>
          )}
        </>
      )}

      {uploadOpen && <FeedUploadSheet currentJourney={currentJourney} onCancel={() => setUploadOpen(false)} onUploaded={handleUploaded} />}
    </section>
  );
}

function FeedPostCard({ post, deleting, onDelete }) {
  return (
    <article className="feed-post">
      <img src={post.imageUrl} alt={post.caption || AR_POST_ALT} loading="lazy" />
      <div className="feed-post__body">
        <div className="feed-post__meta">
          <strong>{decodeLegacyUnicode(post.author?.displayName) || 'QudsPath explorer'}</strong>
          <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
        </div>
        {post.place?.name && <p className="feed-post__place">{localizedValue(post.place.name, 'ar')}</p>}
        {post.caption && <p className="feed-post__caption">{post.caption}</p>}
        {post.canDelete && <button type="button" className="feed-post__delete pressable" disabled={deleting} onClick={() => onDelete(post.id)}>{deleting ? AR_DELETE_LOADING : AR_DELETE}</button>}
      </div>
    </article>
  );
}

function FeedUploadSheet({ currentJourney, onCancel, onUploaded }) {
  const stops = currentJourney?.orderedStops || [];
  const currentIndex = currentJourney?.progress?.currentStopIndex ?? 0;
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [caption, setCaption] = useState('');
  const [journeyId, setJourneyId] = useState(currentJourney?.id || '');
  const [placeId, setPlaceId] = useState(stops[currentIndex]?.placeId || '');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const chooseFile = nextFile => {
    setError('');
    if (!nextFile) return;
    if (!ACCEPTED_TYPES.has(nextFile.type)) return setError('\u0627\u062e\u062a\u0631 \u0635\u0648\u0631\u0629 JPEG \u0623\u0648 PNG \u0623\u0648 WebP.');
    if (nextFile.size > 5 * 1024 * 1024) return setError('\u064a\u062c\u0628 \u0623\u0644\u0627 \u062a\u062a\u062c\u0627\u0648\u0632 \u0627\u0644\u0635\u0648\u0631\u0629 5 \u0645\u064a\u062c\u0627\u0628\u0627\u064a\u062a.');
    setFile(nextFile);
    setPreview(URL.createObjectURL(nextFile));
  };

  const submit = async event => {
    event.preventDefault();
    if (!file || uploading) {
      if (!file) setError('\u0627\u062e\u062a\u0631 \u0635\u0648\u0631\u0629 \u0623\u0648\u0644\u0627\u064b.');
      return;
    }
    setError('');
    setUploading(true);
    const formData = new FormData();
    formData.append('image', file);
    if (caption.trim()) formData.append('caption', caption.trim());
    if (journeyId) formData.append('journeyId', journeyId);
    if (journeyId && placeId) formData.append('placeId', placeId);
    try {
      const response = await createFeedPost(formData);
      setSuccess(true);
      onUploaded?.(response.data);
    } catch (uploadError) {
      setError(imageError(uploadError));
    } finally {
      setUploading(false);
    }
  };

  if (success) {
    return <div className="feed-upload-overlay"><div className="feed-upload-sheet feed-upload-sheet--success" role="dialog" aria-modal="true"><span className="sheet-handle" /><strong>{AR_UPLOAD_SUCCESS}</strong><button type="button" className="builder-continue builder-continue--final pressable" onClick={onCancel}>{AR_DONE}</button></div></div>;
  }

  return (
    <div className="feed-upload-overlay">
      <div className="feed-upload-backdrop" aria-hidden="true" />
      <section className="feed-upload-sheet" role="dialog" aria-modal="true" aria-labelledby="feed-upload-title">
        <span className="sheet-handle" />
        <button type="button" className="sheet-close pressable" onClick={onCancel} aria-label={AR_CLOSE}>×</button>
        <h2 id="feed-upload-title">{AR_UPLOAD_TITLE}</h2>
        <form onSubmit={submit}>
          <label className="feed-file-picker">
            <span>{file ? file.name : AR_CHOOSE_PHOTO}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => chooseFile(event.target.files?.[0])} />
          </label>
          {preview && <img className="feed-upload-preview" src={preview} alt={AR_PREVIEW} />}
          <label className="feed-upload-field">{AR_OPTIONAL_CAPTION}
            <textarea value={caption} maxLength="500" onChange={event => setCaption(event.target.value)} placeholder={AR_CAPTION_PLACEHOLDER} />
          </label>
          <label className="feed-upload-field">{AR_RELATED_JOURNEY}
            <select value={journeyId} onChange={event => { setJourneyId(event.target.value); if (!event.target.value) setPlaceId(''); }}>
              <option value="">{AR_NO_JOURNEY}</option>
              {currentJourney && <option value={currentJourney.id}>{AR_CURRENT_JOURNEY}</option>}
            </select>
          </label>
          <label className="feed-upload-field">{AR_RELATED_PLACE}
            <select value={placeId} disabled={!journeyId} onChange={event => setPlaceId(event.target.value)}>
              <option value="">{AR_NO_PLACE}</option>
              {journeyId && stops.map(stop => <option key={stop.placeId} value={stop.placeId}>{localizedValue(stop.name, 'ar') || stop.slug}</option>)}
            </select>
          </label>
          {error && <p className="feed-upload-error" role="alert">{error}</p>}
          {uploading && <p className="feed-upload-progress" role="status"><progress /> {AR_UPLOAD_PROGRESS}</p>}
          <div className="feed-upload-actions">
            <button type="submit" className="builder-continue builder-continue--final pressable" disabled={uploading}>{uploading ? AR_UPLOAD_PROGRESS : error ? AR_RETRY : AR_PUBLISH}</button>
            <button type="button" className="sheet-cancel pressable" onClick={onCancel} disabled={uploading}>{AR_CANCEL}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function UploadIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="8" cy="10" r="1.5" /><path d="M3 16l5-5 4 4 3-3 6 5" /></svg>;
}
