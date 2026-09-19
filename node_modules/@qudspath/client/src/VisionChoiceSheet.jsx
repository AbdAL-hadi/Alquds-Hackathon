export default function VisionChoiceSheet({ open, onChooseHeritage, onChooseFairPrice, onClose }) {
  if (!open) return null;

  return (
    <div className="scanner-layer" role="presentation">
      <button type="button" className="scanner-backdrop" aria-label="Close AI Vision choices" onClick={onClose} />
      <section className="scanner-sheet vision-choice-sheet" role="dialog" aria-modal="true" aria-labelledby="vision-choice-title">
        <div className="scanner-header">
          <div>
            <p className="scanner-kicker">AI Vision</p>
            <h2 id="vision-choice-title">Choose a guide</h2>
          </div>
          <button type="button" className="scanner-close pressable" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="vision-choice-list">
          <button type="button" className="vision-choice pressable" onClick={onChooseHeritage}>
            <span className="vision-choice__icon" aria-hidden="true">⌖</span>
            <span>
              <strong>Explore Heritage</strong>
              <small>Take a photo of a landmark and discover its story.</small>
            </span>
            <i aria-hidden="true">›</i>
          </button>
          <button type="button" className="vision-choice vision-choice--price pressable" onClick={onChooseFairPrice}>
            <span className="vision-choice__icon" aria-hidden="true">₪</span>
            <span>
              <strong>Check Fair Price</strong>
              <small>Take a photo of a product and see its typical local price range.</small>
            </span>
            <i aria-hidden="true">›</i>
          </button>
        </div>
      </section>
    </div>
  );
}
