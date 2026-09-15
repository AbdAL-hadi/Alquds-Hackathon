import { useState } from 'react';

const VISITS = [
  ['Western Wall', 'حائط البراق', 'Jewish Quarter', '38 min', 'Sep 10', 'https://images.unsplash.com/photo-1674081955060-91977a989f61?w=400&h=300&fit=crop&auto=format'],
  ['Dome of the Rock', 'قبة الصخرة', 'Al-Haram Al-Sharif', '52 min', 'Sep 8', 'https://images.unsplash.com/photo-1529079875474-0a66a1f176d0?w=400&h=300&fit=crop&crop=bottom&auto=format'],
  ['Muristan Bazaar', 'مرستان البازار', 'Christian Quarter', '1h 14m', 'Sep 6', 'https://images.unsplash.com/photo-1506972905718-359e73c4c49a?w=400&h=300&fit=crop&auto=format'],
];

const STAMPS = ['Jaffa Gate', 'Holy Sepulchre', 'Dome of Rock', 'Western Wall', 'Via Dolorosa', 'Damascus Gate'];

const BADGES = [
  ['Gate Keeper', 'حارس البوابات', 'Visited all 8 Old City gates', 8, 8],
  ['Quarter Pilgrim', 'حاج الأحياء', 'Explored all four quarters', 4, 4],
  ['Storyteller', 'الراوي', 'Shared 3 journey memories', 3, 3],
  ['Sacred Seeker', 'باحث المقدسات', 'Visit 10 sacred sites', 7, 10],
  ['Market Wanderer', 'جوّال الأسواق', 'Visit 5 historic markets', 3, 5],
];

export default function PassportScreen({ onBack }) {
  const [tab, setTab] = useState('visits');

  return (
    <section className="passport-screen" aria-labelledby="passport-title">
      <header className="passport-cover">
        {onBack && (
          <button type="button" className="passport-back pressable" onClick={onBack}>
            <BackIcon />
            Back
          </button>
        )}
        <div className="passport-id">
          <div>
            <p>QudsPath · Travel Passport</p>
            <h1 id="passport-title">Nour Mansour</h1>
            <span lang="ar">نور منصور · Explorer</span>
          </div>
          <strong>NM</strong>
        </div>

        <div className="passport-stats">
          {[
            ['31', 'places visited'],
            ['4', 'journeys'],
            ['11.8', 'km walked'],
            ['18', 'hours explored'],
          ].map(([value, label]) => (
            <p key={label}><b>{value}</b><span>{label}</span></p>
          ))}
        </div>

        <nav className="passport-tabs" aria-label="Passport sections">
          {['visits', 'badges'].map((item) => (
            <button key={item} type="button" className="pressable" aria-current={tab === item ? 'page' : undefined} onClick={() => setTab(item)}>
              {item}
            </button>
          ))}
        </nav>
      </header>

      <div className="passport-content">
        {tab === 'visits' ? <Visits /> : <Badges />}
      </div>
    </section>
  );
}

function Visits() {
  return (
    <>
      <div className="passport-section-head">
        <p className="stop-label">Recent visits</p>
        <span>31 total</span>
      </div>
      <div className="visit-list">
        {VISITS.map(([name, arabic, quarter, duration, date, image]) => (
          <article key={name} className="visit-row">
            <img src={image} alt="" />
            <div>
              <h2>{name}</h2>
              <p><span>{quarter}</span><i /> <span>{date}</span></p>
              <small lang="ar">{arabic}</small>
            </div>
            <em>{duration}</em>
          </article>
        ))}
      </div>

      <p className="stop-label stamp-label">Stamps collected</p>
      <div className="passport-stamp-grid">
        {STAMPS.map((stamp) => <Stamp key={stamp} label={stamp} />)}
        <Stamp />
      </div>
      <p className="stamp-total">6 of 32 landmarks stamped</p>
    </>
  );
}

function Badges() {
  return (
    <div className="badge-list">
      <p className="stop-label">Earned · 3</p>
      {BADGES.map(([title, arabic, desc, progress, total], index) => {
        const earned = progress === total;
        return (
          <article key={title} className={earned ? 'badge-row badge-row--earned' : 'badge-row'}>
            <span className="badge-check">{earned ? <CheckIcon /> : <LockIcon />}</span>
            <div>
              <h2>{title}<small lang="ar">{arabic}</small></h2>
              <p>{desc}</p>
              {!earned && <i><b style={{ width: `${(progress / total) * 100}%` }} /></i>}
            </div>
            <em>{earned ? 'Earned' : `${progress}/${total}`}</em>
          </article>
        );
      })}
    </div>
  );
}

function Stamp({ label }) {
  return (
    <span className={label ? 'passport-stamp' : 'passport-stamp passport-stamp--empty'}>
      {label ? (
        <>
          <ArchIcon />
          <b>{label}</b>
          <small>Sep ’26</small>
        </>
      ) : '+'}
    </span>
  );
}

function BackIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>;
}

function CheckIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>;
}

function LockIcon() {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;
}

function ArchIcon() {
  return <svg width="16" height="10" viewBox="0 0 16 10" fill="none" aria-hidden="true"><path d="M2 9Q2 1 8 1t6 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>;
}
