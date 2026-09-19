import { useEffect } from 'react';

const STEPS = [
  'Matching your interests',
  'Checking walking requirements',
  'Fitting stops into your available time',
  'Considering your budget',
  'Finding comfortable breaks',
];

export default function JourneyGenerating({ onComplete }) {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 7800);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <section className="generating-screen" aria-labelledby="generating-title">
      <div className="route-visual" aria-hidden="true">
        <svg viewBox="0 0 220 220" width="220" height="220">
          <defs>
            <pattern id="route-grid" width="22" height="22" patternUnits="userSpaceOnUse">
              <path d="M22 0 L0 0 0 22" fill="none" stroke="rgba(184,138,68,.07)" strokeWidth=".5" />
            </pattern>
          </defs>
          <rect width="220" height="220" rx="20" fill="url(#route-grid)" />
          <g stroke="rgba(184,138,68,.11)" strokeWidth="1" fill="none">
            <path d="M20 50 Q80 30 140 60 T200 40" />
            <path d="M10 110 Q60 90 120 115 T210 100" />
            <path d="M30 170 Q90 155 150 175 T205 165" />
            <path d="M55 15 Q45 80 60 140 T50 205" />
            <path d="M115 10 Q105 75 118 138 T110 210" />
            <path d="M170 20 Q165 85 175 145 T168 208" />
          </g>
          <path className="route-visual__guide" d="M110 28 Q117 50 68 72 Q82 80 152 88 Q130 113 52 138 Q63 143 130 148 Q137 170 88 192" />
          <path className="route-visual__path" d="M110 28 Q117 50 68 72 Q82 80 152 88 Q130 113 52 138 Q63 143 130 148 Q137 170 88 192" />
          {[['110', '28'], ['68', '72'], ['152', '88'], ['52', '138'], ['130', '148'], ['88', '192']].map(([cx, cy], index) => (
            <g key={`${cx}-${cy}`} className="route-node" style={{ animationDelay: `${index * 1.15}s` }}>
              <circle cx={cx} cy={cy} r="7" />
              <circle cx={cx} cy={cy} r="3.5" />
            </g>
          ))}
        </svg>
      </div>

      <h1 id="generating-title">Building your Jerusalem journey...</h1>

      <div className="planning-steps">
        {STEPS.map((step, index) => (
          <div key={step} className="planning-step" style={{ animationDelay: `${index * 1.25}s` }}>
            <span className="planning-step__dot" aria-hidden="true" />
            <span>{step}</span>
          </div>
        ))}
      </div>

      <p>Every journey can be adjusted later.</p>
    </section>
  );
}
