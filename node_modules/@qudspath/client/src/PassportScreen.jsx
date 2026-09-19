import { useState } from 'react';
import { decodeLegacyUnicode } from './services/text.js';

const EMPTY_PASSPORT = {
  stamps: [],
  challenges: [],
  visitedPlacesCount: 0,
  completedJourneysCount: 0,
  localImpact: null,
};

const AR_STAMP = '\u062e\u062a\u0645';
const AR_PASSPORT = '\u062c\u0648\u0627\u0632 \u0627\u0644\u0642\u062f\u0633';
const AR_EXPLORER = '\u0645\u0633\u062a\u0643\u0634\u0641 \u0627\u0644\u0642\u062f\u0633';
const AR_LOGOUT = '\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062e\u0631\u0648\u062c';
const AR_VISITED_PLACE = '\u0645\u0643\u0627\u0646 \u062a\u0645\u062a \u0632\u064a\u0627\u0631\u062a\u0647';
const AR_COMPLETED_JOURNEYS = '\u0631\u062d\u0644\u0627\u062a \u0645\u0643\u062a\u0645\u0644\u0629';
const AR_COMPLETED_CHALLENGES = '\u062a\u062d\u062f\u064a\u0627\u062a \u0645\u0643\u062a\u0645\u0644\u0629';
const AR_VISITS_STAMPS = '\u0627\u0644\u0632\u064a\u0627\u0631\u0627\u062a \u0648\u0627\u0644\u0623\u062e\u062a\u0627\u0645';
const AR_CHALLENGES = '\u0627\u0644\u062a\u062d\u062f\u064a\u0627\u062a';
const AR_RECENT_VISITS = '\u0627\u0644\u0632\u064a\u0627\u0631\u0627\u062a \u0627\u0644\u0623\u062e\u064a\u0631\u0629';
const AR_TOTAL = '\u0625\u062c\u0645\u0627\u0644\u0627';
const AR_COLLECTED_STAMPS = '\u0627\u0644\u0623\u062e\u062a\u0627\u0645 \u0627\u0644\u0645\u062c\u0645\u0639\u0629';
const AR_SAVED_STAMPS = '\u062e\u062a\u0645\u0629 \u0645\u062d\u0641\u0648\u0638\u0629';
const AR_NO_VISITS = '\u0644\u0645 \u062a\u0633\u062c\u0644 \u0632\u064a\u0627\u0631\u0627\u062a \u0628\u0639\u062f.';
const AR_FIRST_STAMP = '\u0627\u0643\u062a\u0634\u0641 \u0645\u0643\u0627\u0646\u064b\u0627 \u0644\u0625\u0636\u0627\u0641\u0629 \u0623\u0648\u0644 \u062e\u062a\u0645\u0629.';
const AR_COMPLETE = '\u0645\u0643\u062a\u0645\u0644';
const AR_NO_CHALLENGES = '\u0644\u0627 \u062a\u0648\u062c\u062f \u062a\u062d\u062f\u064a\u0627\u062a \u0645\u062a\u0627\u062d\u0629 \u062d\u0627\u0644\u064a\u064b\u0627.';

function formatDate(value) {
  if (!value) return '';
  try {
    return new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
  } catch {
    return '';
  }
}

function stampLabel(stamp) {
  return decodeLegacyUnicode(stamp?.title || stamp?.type || AR_STAMP);
}

export default function PassportScreen({ onBack, onLogout, passport, user, embedded = false }) {
  const [tab, setTab] = useState('visits');
  const data = { ...EMPTY_PASSPORT, ...(passport || {}) };
  const title = user?.displayName || user?.name || '\u0645\u0633\u062a\u0643\u0634\u0641 \u0627\u0644\u0642\u062f\u0633';
  const initials = title.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'QP';
  const tabButtons = (
    <nav className="passport-tabs" aria-label="Passport sections">
      {['visits', 'badges'].map(item => (
        <button key={item} type="button" className="pressable" aria-current={tab === item ? 'page' : undefined} onClick={() => setTab(item)}>
          {item === 'visits' ? AR_VISITS_STAMPS : AR_CHALLENGES}
        </button>
      ))}
    </nav>
  );

  if (embedded) {
    return (
      <section className="passport-screen passport-screen--embedded" aria-labelledby="passport-title">
        <header className="passport-embedded-head">
          <div>
            <p className="stop-label">QudsPath Passport</p>
            <h2 id="passport-title">{AR_PASSPORT}</h2>
          </div>
          {tabButtons}
        </header>
        <div className="passport-content">{tab === 'visits' ? <Visits passport={data} /> : <Badges passport={data} />}</div>
      </section>
    );
  }

  return (
    <section className="passport-screen" aria-labelledby="passport-title">
      <header className="passport-cover">
        {onBack && <button type="button" className="passport-back pressable" onClick={onBack}><BackIcon />Back</button>}
        <div className="passport-id">
          <div>
            <p>QudsPath · Travel Passport</p>
            <h1 id="passport-title">{title}</h1>
            <span lang="ar">{user?.preferredLanguage === 'en' ? 'Explorer' : AR_EXPLORER}</span>
          </div>
          <strong>{initials}</strong>
        </div>
        {onLogout && <button type="button" className="passport-logout pressable" onClick={onLogout}>{AR_LOGOUT}</button>}
        <div className="passport-stats">
          <Stat value={data.visitedPlacesCount} label={AR_VISITED_PLACE} />
          <Stat value={data.completedJourneysCount} label={AR_COMPLETED_JOURNEYS} />
          <Stat value={data.stamps.length} label={AR_STAMP} />
          <Stat value={data.challenges.filter(challenge => challenge.completed).length} label={AR_COMPLETED_CHALLENGES} />
        </div>
        {tabButtons}
      </header>
      <div className="passport-content">{tab === 'visits' ? <Visits passport={data} /> : <Badges passport={data} />}</div>
    </section>
  );
}

function Stat({ value, label }) {
  return <p><b>{value}</b><span>{label}</span></p>;
}

function Visits({ passport }) {
  const visits = passport.stamps.filter(stamp => stamp.type === 'place_visit');
  return (
    <>
      <div className="passport-section-head">
        <p className="stop-label">{AR_RECENT_VISITS}</p>
        <span>{passport.visitedPlacesCount} {AR_TOTAL}</span>
      </div>
      {visits.length ? (
        <div className="passport-visit-list">
          {visits.slice().sort((a, b) => new Date(b.earnedAt) - new Date(a.earnedAt)).map(stamp => (
            <article key={stamp.key} className="passport-visit-row">
              <span className="passport-visit-mark"><ArchIcon /></span>
              <div>
                <h3>{stampLabel(stamp)}</h3>
                <p>{decodeLegacyUnicode(stamp.description) || '\u062a\u0645 \u062a\u0633\u062c\u064a\u0644 \u0632\u064a\u0627\u0631\u062a\u0643.'}</p>
              </div>
              <time dateTime={stamp.earnedAt}>{formatDate(stamp.earnedAt)}</time>
            </article>
          ))}
        </div>
      ) : <EmptyState message={AR_NO_VISITS} />}

      <p className="stop-label stamp-label">{AR_COLLECTED_STAMPS}</p>
      {passport.stamps.length ? (
        <div className="passport-stamp-grid">
          {passport.stamps.map(stamp => <Stamp key={stamp.key} stamp={stamp} />)}
        </div>
      ) : <EmptyState message={AR_FIRST_STAMP} />}
      <p className="stamp-total">{passport.stamps.length} {AR_SAVED_STAMPS}</p>
    </>
  );
}

function Badges({ passport }) {
  const challenges = passport.challenges || [];
  return (
    <div className="badge-list">
      <p className="stop-label">{AR_COMPLETED_CHALLENGES} {'\u00b7'} {challenges.filter(challenge => challenge.completed).length}</p>
      {challenges.length ? challenges.map(challenge => {
        const value = Number(challenge.value || 0);
        const target = Number(challenge.target || 1);
        const completed = Boolean(challenge.completed);
        return (
          <article key={challenge.id} className={completed ? 'badge-row badge-row--earned' : 'badge-row'}>
            <span className="badge-check">{completed ? <CheckIcon /> : <LockIcon />}</span>
            <div>
              <h2>{decodeLegacyUnicode(challenge.title)}</h2>
              <p>{decodeLegacyUnicode(challenge.description)}</p>
              {!completed && <i><b style={{ width: `${Math.min(100, (value / target) * 100)}%` }} /></i>}
            </div>
            <em>{completed ? AR_COMPLETE : `${value}/${target}`}</em>
          </article>
        );
      }) : <EmptyState message={AR_NO_CHALLENGES} />}
    </div>
  );
}

function Stamp({ stamp }) {
  return (
    <span className="passport-stamp">
      <ArchIcon />
      <b>{stampLabel(stamp)}</b>
      <small>{formatDate(stamp.earnedAt)}</small>
    </span>
  );
}

function EmptyState({ message }) {
  return <p className="passport-empty-state">{message}</p>;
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
