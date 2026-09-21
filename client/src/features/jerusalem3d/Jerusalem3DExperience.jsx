import { useEffect, useRef, useState } from 'react';
import { createJerusalemScene } from './three/JerusalemScene.js';

const BackIcon = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 4.5-5.5 5.5 5.5 5.5M7.5 10H17" /></svg>;

export default function Jerusalem3DExperience({ onExit }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const joystickRef = useRef(null);
  const knobRef = useRef(null);
  const hotspotRef = useRef(null);
  const controllerRef = useRef(null);
  const tipStartTimerRef = useRef(null);
  const [loading, setLoading] = useState({ percent: 2, copy: 'Preparing the captured environment' });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [touchMode, setTouchMode] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [debugVisible, setDebugVisible] = useState(false);
  const [debugState, setDebugState] = useState(null);
  const [needsDesktopStart, setNeedsDesktopStart] = useState(false);

  useEffect(() => {
    let controller;
    try {
      controller = createJerusalemScene({
        canvas: canvasRef.current,
        container: containerRef.current,
        joystickElement: joystickRef.current,
        knobElement: knobRef.current,
        hotspotElement: hotspotRef.current,
        onLoading: (percent, copy) => setLoading((current) => ({ percent: percent ?? current.percent, copy })),
        onReady: () => {
          setReady(true);
          setNeedsDesktopStart(!window.matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints === 0);
          tipStartTimerRef.current = setTimeout(() => setShowTip(true), 350);
        },
        onError: setError,
        onTouchMode: setTouchMode,
        onDebugState: setDebugState
      });
    } catch (initializationError) {
      console.error('[Jerusalem3D] initialization failed', initializationError);
      setError(`The 3D viewer could not start: ${initializationError.message || 'WebGL initialization failed.'}`);
      return undefined;
    }
    controllerRef.current = controller;

    const onKeyDown = (event) => {
      if (event.code === 'KeyC' && import.meta.env.DEV && !event.repeat) {
        setDebugVisible(controller.toggleDebug());
      }
      if (event.code === 'Escape') setOptionsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(tipStartTimerRef.current);
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!showTip) return undefined;
    const timer = setTimeout(() => setShowTip(false), 4400);
    return () => clearTimeout(timer);
  }, [showTip]);

  useEffect(() => {
    if (optionsOpen || infoOpen) controllerRef.current?.pauseInput();
    else if (ready && touchMode) controllerRef.current?.resumeInput();
  }, [infoOpen, optionsOpen, ready, touchMode]);

  const startDesktopInput = () => {
    setNeedsDesktopStart(false);
    controllerRef.current?.resumeInput();
  };

  const exitExperience = () => {
    controllerRef.current?.pauseInput();
    if (document.pointerLockElement) document.exitPointerLock?.();
    if (document.fullscreenElement) void document.exitFullscreen?.();
    onExit();
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) await containerRef.current?.requestFullscreen?.();
      else await document.exitFullscreen?.();
    } catch (fullscreenError) {
      console.warn('[Jerusalem] Fullscreen is not available.', fullscreenError);
    }
    setOptionsOpen(false);
  };

  return (
    <div className="jerusalem3d__viewer" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="jerusalem3d__canvas"
        aria-label="Jerusalem Old City virtual heritage scene"
        onClick={() => {
          setOptionsOpen(false);
          if (!infoOpen && ready) startDesktopInput();
        }}
      />

      {!ready && (
        <section className="jerusalem3d__loading" aria-live="polite">
          <button className="jerusalem3d__floating jerusalem3d__loading-exit" type="button" aria-label="Exit 3D experience" onClick={exitExperience}>
            <BackIcon /><span>Back</span>
          </button>
          <div className="jerusalem3d__loading-content">
            <div className="jerusalem3d__loading-mark" aria-hidden="true" />
            <p className="jerusalem3d__eyebrow">Virtual heritage archive</p>
            <h1>Loading Jerusalem...</h1>
            <div className="jerusalem3d__progress-track"><div className="jerusalem3d__progress-bar" style={{ width: `${Math.max(2, loading.percent)}%` }} /></div>
            <p className="jerusalem3d__progress-copy">{loading.copy}</p>
          </div>
        </section>
      )}

      <div className={`jerusalem3d__experience-ui${ready ? '' : ' jerusalem3d__hidden'}`}>
        <div className="jerusalem3d__topbar">
          <button className="jerusalem3d__floating" type="button" aria-label="Exit 3D experience" onClick={exitExperience}>
            <BackIcon /><span>Back</span>
          </button>
          <div className="jerusalem3d__options-wrap">
            <button
              className="jerusalem3d__floating jerusalem3d__icon-control"
              type="button"
              aria-label="More options"
              aria-expanded={optionsOpen}
              onClick={(event) => { event.stopPropagation(); setOptionsOpen((open) => !open); }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="4" cy="10" r="1.25" /><circle cx="10" cy="10" r="1.25" /><circle cx="16" cy="10" r="1.25" /></svg>
            </button>
            <div className={`jerusalem3d__options-menu${optionsOpen ? '' : ' jerusalem3d__hidden'}`} role="menu" onPointerDown={(event) => event.stopPropagation()}>
              <button type="button" role="menuitem" onClick={() => { controllerRef.current?.reset(); setOptionsOpen(false); }}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.3 7.1A6 6 0 1 1 4 12M4.3 7.1V3.8M4.3 7.1h3.3" /></svg>
                <span>Reset view</span>
              </button>
              {document.fullscreenEnabled && (
                <button type="button" role="menuitem" onClick={toggleFullscreen}>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 3.5h-4v4M12.5 3.5h4v4M7.5 16.5h-4v-4M12.5 16.5h4v-4" /></svg>
                  <span>Fullscreen</span>
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="jerusalem3d__reticle" aria-hidden="true" />
        <div className={`jerusalem3d__tip${showTip ? ' jerusalem3d__tip--visible' : ' jerusalem3d__hidden'}`} role="status">
          <span className="jerusalem3d__tip-dot" aria-hidden="true" />
          <span>{touchMode ? 'Drag to look · Use the joystick to walk' : 'Use keyboard and mouse to explore'}</span>
        </div>
        <div className={`jerusalem3d__mobile-controls${touchMode ? '' : ' jerusalem3d__hidden'}`} aria-label="Touch movement controls">
          <div ref={joystickRef} className="jerusalem3d__joystick" role="application" aria-label="Virtual movement joystick">
            <div className="jerusalem3d__joystick-guide" aria-hidden="true" />
            <div ref={knobRef} className="jerusalem3d__joystick-knob" aria-hidden="true" />
          </div>
        </div>
        {touchMode && ready && (
          <div className="jerusalem3d__orientation-hint" role="status">
            <svg viewBox="0 0 20 20" aria-hidden="true"><rect x="5.5" y="2.5" width="9" height="15" rx="1.8" /><path d="M2.5 7.5A8 8 0 0 0 5 15M17.5 12.5A8 8 0 0 0 15 5" /></svg>
            <span>Rotate your phone for the best 3D experience</span>
          </div>
        )}
      </div>

      {!touchMode && ready && needsDesktopStart && (
        <button className="jerusalem3d__desktop-start" type="button" onClick={startDesktopInput}>
          <span>Click to explore</span>
          <small>WASD to walk · Mouse to look</small>
        </button>
      )}

      <button
        ref={hotspotRef}
        className={`jerusalem3d__hotspot${ready ? '' : ' jerusalem3d__hidden'}`}
        type="button"
        aria-label="Learn about Jerusalem Old City"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => { event.stopPropagation(); setInfoOpen(true); }}
      ><span /></button>

      <aside className={`jerusalem3d__info${infoOpen ? '' : ' jerusalem3d__hidden'}`} aria-labelledby="jerusalem-info-title" onPointerDown={(event) => event.stopPropagation()}>
        <button className="jerusalem3d__close" type="button" aria-label="Close information panel" onClick={() => { setInfoOpen(false); if (!touchMode) startDesktopInput(); }}>×</button>
        <p className="jerusalem3d__eyebrow">Heritage point</p>
        <h2 id="jerusalem-info-title">Jerusalem Old City</h2>
        <p>Explore the historic urban fabric of Jerusalem through an interactive 3D reconstruction captured from the real environment.</p>
        <div className="jerusalem3d__panel-actions"><button type="button" disabled>Listen</button><button type="button" disabled>Ask AI</button></div>
      </aside>

      {error && <div className="jerusalem3d__error" role="alert">{error}</div>}
      {import.meta.env.DEV && debugVisible && debugState && (
        <aside className="jerusalem3d__debug">
          <strong>Collision Debug</strong><small>Press C to close</small>
          <dl><dt>X</dt><dd>{debugState.position.x.toFixed(2)}</dd><dt>Y</dt><dd>{debugState.position.y.toFixed(2)}</dd><dt>Z</dt><dd>{debugState.position.z.toFixed(2)}</dd><dt>Grounded</dt><dd>{String(debugState.grounded)}</dd><dt>Collision</dt><dd>{String(debugState.collision)}</dd></dl>
          <button type="button" onClick={() => controllerRef.current?.reset()}>Reset Player</button>
        </aside>
      )}
    </div>
  );
}
