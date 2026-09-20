export default function Jerusalem3DLanding({ onEnter }) {
  return (
    <div className="jerusalem3d__landing">
      <div className="jerusalem3d__landing-glow" aria-hidden="true" />
      <div className="jerusalem3d__welcome-card">
        <div className="jerusalem3d__seal" aria-hidden="true"><span>J</span></div>
        <p className="jerusalem3d__eyebrow">A real-world 3D capture</p>
        <h1>Jerusalem Virtual Heritage</h1>
        <p className="jerusalem3d__subtitle">Experience Jerusalem in 3D</p>
        <button className="jerusalem3d__primary" type="button" onClick={onEnter}>
          <span>Enter Experience</span>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 6l4 4-4 4" /></svg>
        </button>
        <p className="jerusalem3d__credit">“The Old City Jerusalem” by MiddleAsset · CC BY 4.0</p>
      </div>
    </div>
  );
}
