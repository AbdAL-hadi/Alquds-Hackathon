import { videoLibrary } from './data/videoLibrary.js';

export default function VideoLibrary({ onBack, onOpenVideo }) {
  return (
    <section className="video-library" aria-labelledby="video-library-title">
      <header className="video-library__header">
        <button type="button" className="place-back place-back--light pressable" onClick={onBack} aria-label="Back home">
          <BackIcon />
        </button>
        <p className="type-label">Jerusalem Stories</p>
        <h1 id="video-library-title">Stories of Jerusalem</h1>
        <p>Watch the supplied cultural story videos before choosing your next stop.</p>
      </header>

      <div className="video-library__list">
        {videoLibrary.map((video, index) => (
          <button key={video.id} type="button" className="video-card pressable" onClick={() => onOpenVideo?.(video)}>
            <span className="video-card__media">
              {video.posterUrl ? <img src={video.posterUrl} alt="" loading="lazy" /> : <VideoPlaceholder index={index + 1} />}
            </span>
            <span className="video-card__copy">
              <strong>{video.title}</strong>
              <small>{video.description}</small>
            </span>
            <span className="video-card__arrow" aria-hidden="true">&rsaquo;</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function VideoPlaceholder({ index }) {
  return (
    <span className="video-placeholder" aria-hidden="true">
      <PlayIcon />
      <small>{index}</small>
    </span>
  );
}

function BackIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>;
}

function PlayIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4l12 8-12 8V4z" /></svg>;
}
