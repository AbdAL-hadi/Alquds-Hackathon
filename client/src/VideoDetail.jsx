import { getVideoById } from './data/videoLibrary.js';

export default function VideoDetail({ videoId, onBack, onOpenPlace }) {
  const video = getVideoById(videoId);

  if (!video) {
    return (
      <section className="video-detail video-detail--empty">
        <button type="button" className="place-back place-back--light pressable" onClick={onBack} aria-label="Back to videos">
          <BackIcon />
        </button>
        <p className="place-details-state">Video not available.</p>
      </section>
    );
  }

  return (
    <section className="video-detail" aria-labelledby="video-detail-title">
      <header className="video-detail__header">
        <button type="button" className="place-back pressable" onClick={onBack} aria-label="Back to videos">
          <BackIcon />
        </button>
        <video src={video.videoUrl} poster={video.posterUrl} controls playsInline preload="metadata" />
      </header>

      <div className="video-detail__body">
        <p className="type-label">Jerusalem Stories</p>
        <h1 id="video-detail-title">{video.title}</h1>
        {video.description && <p>{video.description}</p>}
        {video.relatedPlaceSlugs.length > 0 && (
          <div className="video-detail__places">
            {video.relatedPlaceSlugs.map(slug => (
              <button key={slug} type="button" className="builder-continue builder-continue--final pressable" onClick={() => onOpenPlace?.(slug)}>
                Explore this place
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function BackIcon() {
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M19 12H5M12 5l-7 7 7 7" /></svg>;
}
