import { useEffect, useState } from 'react';
import AccountAccessScreen from './AccountAccessScreen.jsx';
import { deleteFeedPost } from './feedApi.js';
import { decodeLegacyUnicode, localizedValue } from './services/text.js';

const AR_RETRY = '\u0625\u0639\u0627\u062f\u0629 \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629';
const AR_PROFILE_ERROR = '\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0634\u062e\u0635\u064a.';
const AR_BACK_TO_PROFILE = '\u0627\u0644\u0639\u0648\u062f \u0625\u0644\u0649 \u0627\u0644\u0645\u0644\u0641';
const AR_PROFILE = '\u0645\u0644\u0641\u0643 \u0627\u0644\u0634\u062e\u0635\u064a';
const AR_PROFILE_COPY = '\u0627\u062d\u0641\u0638 \u0631\u062d\u0644\u0627\u062a\u0643 \u0648\u0623\u062e\u062a\u0627\u0645 \u062c\u0648\u0627\u0632\u0643 \u0648\u0635\u0648\u0631\u0643 \u0641\u064a \u0645\u0643\u0627\u0646 \u0648\u0627\u062d\u062f.';
const AR_LOGIN = '\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062f\u062e\u0648\u0644';
const AR_REGISTER = '\u0625\u0646\u0634\u0627\u0621 \u062d\u0633\u0627\u0628';
const AR_GUEST_NOTE = '\u0633\u062a\u0628\u0642\u0649 \u0631\u062d\u0644\u0627\u062a \u0627\u0644\u0636\u064a\u0641 \u0645\u062d\u0641\u0648\u0638\u0629.';
const AR_EDIT = '\u062a\u0639\u062f\u064a\u0644';
const AR_LOGOUT = '\u062a\u0633\u062c\u064a\u0644 \u0627\u0644\u062e\u0631\u0648\u062c';
const AR_PROFILE_LOADING = '\u062c\u0627\u0631\u064d \u062a\u062d\u0645\u064a\u0644 \u0645\u0644\u0641\u0643...';
const AR_JOURNEY = '\u0631\u062d\u0644\u0629';
const AR_COMPLETED_JOURNEY = '\u0631\u062d\u0644\u0629 \u0645\u0643\u062a\u0645\u0644\u0629';
const AR_VISITED_PLACE = '\u0645\u0643\u0627\u0646 \u0645\u0632\u0627\u0631';
const AR_STAMP = '\u062e\u062a\u0645\u0629';
const AR_PHOTO = '\u0635\u0648\u0631\u0629';
const AR_IMPACT = '\u0623\u062b\u0631\u064a \u0627\u0644\u0645\u062d\u0644\u064a';
const AR_POINT = '\u0646\u0642\u0637\u0629';
const AR_IMPACT_COPY = '\u0632\u0631 \u0627\u0644\u0623\u0633\u0648\u0627\u0642 \u0648\u0627\u0644\u0645\u0648\u0627\u0642\u0639 \u0627\u0644\u0645\u062d\u0644\u064a\u0629 \u0644\u0628\u0646\u0627\u0621 \u0623\u062b\u0631\u0643.';
const AR_NO_CATEGORIES = '\u0644\u0645 \u062a\u062d\u062f\u062f \u062a\u0635\u0646\u064a\u0641\u0627\u062a \u0628\u0639\u062f';
const AR_MY_JOURNEYS = '\u0631\u062d\u0644\u0627\u062a\u064a';
const AR_TOTAL = '\u0625\u062c\u0645\u0627\u0644\u0627';
const AR_STOPS = '\u0645\u0648\u0627\u0642\u0641';
const AR_COMPLETED = '\u0645\u0643\u062a\u0645\u0644';
const AR_OPEN = '\u0641\u062a\u062d';
const AR_NO_JOURNEYS = '\u0644\u0645 \u062a\u0646\u0634\u0626 \u0631\u062d\u0644\u0629 \u0628\u0639\u062f.';
const AR_MY_PHOTOS = '\u0635\u0648\u0631\u064a';
const AR_POST = '\u0645\u0646\u0634\u0648\u0631';
const AR_NO_PHOTOS = '\u0644\u0645 \u062a\u0634\u0627\u0631\u0643 \u0635\u0648\u0631\u0629 \u0628\u0639\u062f.';
const AR_DELETE_LOADING = '\u062c\u0627\u0631\u064d \u0627\u0644\u062d\u0630\u0641...';
const AR_DELETE = '\u062d\u0630\u0641';
const AR_EDIT_PROFILE = '\u062a\u0639\u062f\u064a\u0644 \u0627\u0644\u0645\u0644\u0641';
const AR_NAME = '\u0627\u0644\u0627\u0633\u0645';
const AR_LANGUAGE = '\u0627\u0644\u0644\u063a\u0629';
const AR_ARABIC = '\u0627\u0644\u0639\u0631\u0628\u064a\u0629';
const AR_AVATAR = '\u0631\u0627\u0628\u0637 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0634\u062e\u0635\u064a\u0629';
const AR_SAVE = '\u062d\u0641\u0638 \u0627\u0644\u062a\u0639\u062f\u064a\u0644';
const GUIDE_STATUS = { pending: 'قيد المراجعة', verified: 'Verified Guide', rejected: 'مرفوض' };

function formatDate(value) {
  if (!value) return '';
  try {
    return new Intl.DateTimeFormat('ar', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
  } catch {
    return '';
  }
}

function placeName(place) {
  return localizedValue(place?.name, 'ar');
}

function statusLabel(status) {
  return ({
    planned: '\u0645\u062e\u0637\u0637\u0629',
    active: '\u0646\u0634\u0637\u0629',
    completed: '\u0645\u0643\u062a\u0645\u0644\u0629',
    archived: '\u0645\u0624\u0631\u0634\u0641\u0629',
  })[status] || status || '\u0628\u062f\u0648\u0646 \u062d\u0627\u0644\u0629';
}

export default function ProfileScreen({
  currentUser,
  profile,
  loading = false,
  error = '',
  onRetry,
  onAuthenticated,
  onLogout,
  onUpdateProfile,
  onOpenJourney,
  onOpenAdminEvents,
  onOpenAdminCommunities,
}) {
  const [authMode, setAuthMode] = useState(null);
  const [editing, setEditing] = useState(false);
  const [deleteId, setDeleteId] = useState('');
  const [actionError, setActionError] = useState('');
  const [displayName, setDisplayName] = useState(profile?.user?.displayName || currentUser?.displayName || '');
  const [preferredLanguage, setPreferredLanguage] = useState(profile?.user?.preferredLanguage || currentUser?.preferredLanguage || 'ar');
  const [avatarUrl, setAvatarUrl] = useState(profile?.user?.avatarUrl || currentUser?.avatarUrl || '');

  useEffect(() => {
    const user = profile?.user || currentUser;
    if (!user) return;
    setDisplayName(user.displayName || user.name || '');
    setPreferredLanguage(user.preferredLanguage || 'ar');
    setAvatarUrl(user.avatarUrl || '');
  }, [profile?.user, currentUser]);

  if (!currentUser) {
    if (authMode) {
      return (
        <section className="profile-screen" dir="rtl">
          <button type="button" className="profile-back pressable" onClick={() => setAuthMode(null)}>{AR_BACK_TO_PROFILE}</button>
          <AccountAccessScreen initialMode={authMode} onAuthenticated={onAuthenticated} onCancel={() => setAuthMode(null)} />
        </section>
      );
    }
    return (
      <section className="profile-screen profile-welcome" aria-labelledby="profile-welcome-title" dir="rtl">
        <p className="stop-label">QudsPath</p>
        <span className="profile-welcome__mark" aria-hidden="true"><ProfileIcon /></span>
        <h1 id="profile-welcome-title">{AR_PROFILE}</h1>
        <p>{AR_PROFILE_COPY}</p>
        <div className="profile-welcome__actions">
          <button type="button" className="builder-continue builder-continue--final pressable" onClick={() => setAuthMode('login')}>{AR_LOGIN}</button>
          <button type="button" className="profile-secondary-action pressable" onClick={() => setAuthMode('register')}>{AR_REGISTER}</button>
        </div>
        <p className="profile-welcome__note">{AR_GUEST_NOTE}</p>
      </section>
    );
  }

  const user = profile?.user || currentUser;
  const passport = profile?.passport || null;
  const journeys = profile?.journeys || [];
  const posts = profile?.feedPosts || [];
  const passportStamps = passport?.stamps || [];
  const initials = (user.displayName || user.name || 'QP').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();

  const saveProfile = async event => {
    event.preventDefault();
    setActionError('');
    try {
      await onUpdateProfile?.({ displayName, preferredLanguage, avatarUrl: avatarUrl.trim() || null });
      setEditing(false);
    } catch {
      setActionError('\u062a\u0639\u0630\u0631 \u062d\u0641\u0638 \u062a\u0639\u062f\u064a\u0644\u0627\u062a \u0627\u0644\u0645\u0644\u0641.');
    }
  };

  const removePost = async postId => {
    if (deleteId) return;
    setDeleteId(postId);
    setActionError('');
    try {
      await deleteFeedPost(postId);
      await onRetry?.();
    } catch {
      setActionError('\u062a\u0639\u0630\u0631 \u062d\u0630\u0641 \u0627\u0644\u0645\u0646\u0634\u0648\u0631.');
    } finally {
      setDeleteId('');
    }
  };

  return (
    <section className="profile-screen" aria-labelledby="profile-title" dir="rtl">
      <header className="profile-header">
        <div className="profile-avatar">
          {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : <span>{initials || 'QP'}</span>}
        </div>
        <div className="profile-header__identity">
          <p className="stop-label">QudsPath Profile</p>
          <h1 id="profile-title">{user.displayName || user.name}</h1>
          <p>{user.email}</p>
        </div>
        <button type="button" className="profile-edit-button pressable" onClick={() => setEditing(true)}>{AR_EDIT}</button>
        <button type="button" className="profile-logout-button pressable" onClick={onLogout}>{AR_LOGOUT}</button>
      </header>

      {user.role === 'admin' && <div className="profile-admin-actions"><button type="button" className="profile-admin-events-button pressable" onClick={onOpenAdminEvents}>إدارة الفعاليات</button><button type="button" className="profile-admin-events-button pressable" onClick={onOpenAdminCommunities}>إدارة المجتمعات والمرشدين</button></div>}

      {loading && <div className="profile-state" role="status">{AR_PROFILE_LOADING}</div>}
      {!loading && error && <div className="profile-error" role="alert"><span>{error || AR_PROFILE_ERROR}</span><button type="button" className="pressable" onClick={onRetry}>{AR_RETRY}</button></div>}
      {!loading && !error && (
        <>
          {user.role === 'tour_guide' && (
            <section className="profile-section profile-guide" aria-labelledby="profile-guide-title">
              <div className="profile-section__heading"><h2 id="profile-guide-title">الملف الإرشادي</h2><span className="profile-guide__badge">Tour Guide</span></div>
              <dl>
                <div><dt>الاسم المعروض</dt><dd>{user.guideProfile?.publicName || user.displayName || '—'}</dd></div>
                <div><dt>اللغات</dt><dd>{user.guideProfile?.languages?.join('، ') || '—'}</dd></div>
                <div><dt>نبذة</dt><dd>{user.guideProfile?.bio || '—'}</dd></div>
                <div><dt>حالة التحقق</dt><dd><span className={user.guideProfile?.verificationStatus === 'verified' ? 'profile-guide__verified' : ''}>{GUIDE_STATUS[user.guideProfile?.verificationStatus] || 'غير محددة'}</span></dd></div>
              </dl>
            </section>
          )}
          <section className="profile-stats" aria-label="Profile summary">
            <ProfileStat value={journeys.length} label={AR_JOURNEY} />
            <ProfileStat value={journeys.filter(journey => journey.status === 'completed').length} label={AR_COMPLETED_JOURNEY} />
            <ProfileStat value={passport?.visitedPlacesCount || 0} label={AR_VISITED_PLACE} />
            <ProfileStat value={passportStamps.length} label={AR_STAMP} />
            <ProfileStat value={profile?.feedPostCount || 0} label={AR_PHOTO} />
          </section>

          <section className="profile-section profile-impact" aria-labelledby="profile-impact-title">
            <div className="profile-section__heading"><h2 id="profile-impact-title">{AR_IMPACT}</h2><span>{passport?.localImpact?.score || 0} {AR_POINT}</span></div>
            <p>{decodeLegacyUnicode(passport?.localImpact?.message) || AR_IMPACT_COPY}</p>
            <div className="profile-impact__categories">{(passport?.localImpact?.categoriesSupported || []).length ? passport.localImpact.categoriesSupported.map(category => <span key={category}>{decodeLegacyUnicode(category)}</span>) : <span>{AR_NO_CATEGORIES}</span>}</div>
          </section>

          <section className="profile-section" aria-labelledby="profile-journeys-title">
            <div className="profile-section__heading"><h2 id="profile-journeys-title">{AR_MY_JOURNEYS}</h2><span>{journeys.length} {AR_TOTAL}</span></div>
            {journeys.length ? <div className="profile-journey-list">{journeys.slice(0, 6).map(journey => (
              <article key={journey.id} className="profile-journey-row">
                <div><h3>{decodeLegacyUnicode(journey.title)}</h3><p>{statusLabel(journey.status)} {'\u00b7'} {journey.stopsCount || 0} {AR_STOPS}</p><div className="profile-progress"><i style={{ width: `${journey.progressPercentage || 0}%` }} /></div><small>{journey.progressPercentage || 0}% {AR_COMPLETED}</small></div>
                <button type="button" className="profile-open-button pressable" onClick={() => onOpenJourney?.(journey.id)}>{AR_OPEN}</button>
              </article>
            ))}</div> : <EmptyProfileState message={AR_NO_JOURNEYS} />}
          </section>

          <section className="profile-section" aria-labelledby="profile-posts-title">
            <div className="profile-section__heading"><h2 id="profile-posts-title">{AR_MY_PHOTOS}</h2><span>{profile?.feedPostCount || 0} {AR_POST}</span></div>
            {posts.length ? <div className="profile-post-grid">{posts.map(post => (
              <article key={post.id} className="profile-post">
                <img src={post.imageUrl} alt={post.caption || '\u0635\u0648\u0631\u0629 \u0645\u0646 \u0631\u062d\u0644\u0629'} loading="lazy" />
                <div><time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>{post.place && <p>{placeName(post.place)}</p>}{post.caption && <p>{post.caption}</p>}<button type="button" className="profile-post__delete pressable" disabled={deleteId === post.id} onClick={() => removePost(post.id)}>{deleteId === post.id ? AR_DELETE_LOADING : AR_DELETE}</button></div>
              </article>
            ))}</div> : <EmptyProfileState message={AR_NO_PHOTOS} />}
          </section>
        </>
      )}
      {actionError && <p className="profile-error" role="alert">{actionError}</p>}

      {editing && <div className="profile-edit-overlay"><section className="profile-edit-sheet" role="dialog" aria-modal="true" aria-labelledby="profile-edit-title"><button type="button" className="profile-close-button pressable" onClick={() => setEditing(false)} aria-label="Close">×</button><h2 id="profile-edit-title">{AR_EDIT_PROFILE}</h2><form onSubmit={saveProfile}><label>{AR_NAME}<input value={displayName} onChange={event => setDisplayName(event.target.value)} minLength="2" maxLength="80" required /></label><label>{AR_LANGUAGE}<select value={preferredLanguage} onChange={event => setPreferredLanguage(event.target.value)}><option value="ar">{AR_ARABIC}</option><option value="en">English</option></select></label><label>{AR_AVATAR}<input type="url" value={avatarUrl} onChange={event => setAvatarUrl(event.target.value)} placeholder="https://..." /></label><button type="submit" className="builder-continue builder-continue--final pressable">{AR_SAVE}</button></form></section></div>}
    </section>
  );
}

function ProfileStat({ value, label }) {
  return <p><strong>{value}</strong><span>{label}</span></p>;
}

function EmptyProfileState({ message }) {
  return <p className="profile-empty-state">{message}</p>;
}

function ProfileIcon() {
  return <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20c.8-3.3 3.2-5 7.5-5s6.7 1.7 7.5 5" /></svg>;
}
