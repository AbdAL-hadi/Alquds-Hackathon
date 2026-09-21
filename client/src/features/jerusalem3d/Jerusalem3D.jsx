import { useEffect, useState } from 'react';
import Jerusalem3DExperience from './Jerusalem3DExperience.jsx';
import Jerusalem3DLanding from './Jerusalem3DLanding.jsx';
import './jerusalem3d.css';

export default function Jerusalem3D({ onImmersiveChange }) {
  const [immersive, setImmersive] = useState(false);

  useEffect(() => {
    onImmersiveChange?.(immersive);
    return () => onImmersiveChange?.(false);
  }, [immersive, onImmersiveChange]);

  return (
    <section className={`jerusalem3d${immersive ? ' jerusalem3d--immersive' : ''}`} aria-label="Jerusalem 3D Tour">
      {immersive
        ? <Jerusalem3DExperience onExit={() => setImmersive(false)} />
        : <Jerusalem3DLanding onEnter={() => setImmersive(true)} />}
    </section>
  );
}
