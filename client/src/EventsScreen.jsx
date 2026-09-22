import { useEffect, useState } from 'react';
import { attendEvent, cancelEventAttendance, getEvent, listCommunities, listEvents } from './eventsApi.js';

const CATEGORIES = [
  ['all', 'كل التصنيفات'], ['cultural', 'ثقافي'], ['religious', 'ديني'], ['historical', 'تاريخي'],
  ['food', 'طعام'], ['workshop', 'ورشة'], ['festival', 'مهرجان'], ['walking-tour', 'جولة مشي'], ['other', 'أخرى'],
];
const COMMUNITY_CATEGORIES = [
  ['heritage-history', 'التراث والتاريخ'], ['arts-crafts', 'الفن والحرف'], ['food', 'الطعام والمأكولات'],
  ['families-children', 'العائلات والأطفال'], ['youth-students', 'الشباب والطلاب'], ['religious-paths', 'المسارات الدينية'],
  ['nature-adventures', 'الطبيعة والمغامرات'], ['other', 'أخرى'],
];

function formatDate(value) {
  try { return new Intl.DateTimeFormat('ar', { weekday: 'short', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(value)); } catch { return ''; }
}

function isPast(event) { return new Date(event.endsAt) <= new Date(); }

function categoryLabel(category) { return CATEGORIES.find(item => item[0] === category)?.[1] || category; }
function communityCategoryLabel(category) { return COMMUNITY_CATEGORIES.find(item => item[0] === category)?.[1] || category; }

export default function EventsScreen({ eventId = null, currentUser, onOpenEvent, onBack, onRequireAuth }) {
  if (eventId) return <EventDetails eventId={eventId} currentUser={currentUser} onBack={onBack} onRequireAuth={onRequireAuth} />;
  return <EventList currentUser={currentUser} onOpenEvent={onOpenEvent} onBack={onBack} />;
}

function EventList({ currentUser, onOpenEvent, onBack }) {
  const [filters, setFilters] = useState({ category: 'all', date: 'upcoming', communityId: '' });
  const [communities, setCommunities] = useState([]);
  const [query, setQuery] = useState('');
  const [state, setState] = useState({ status: 'loading', events: [], error: '' });
  const [retry, setRetry] = useState(0);
  useEffect(() => { listCommunities({ limit: 50 }).then(response => setCommunities(response.data || [])).catch(() => {}); }, []);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState(current => ({ ...current, status: 'loading', error: '' }));
      listEvents({ ...filters, category: filters.category === 'all' ? '' : filters.category, q: query.trim() }, { signal: controller.signal })
        .then(response => { if (!controller.signal.aborted) setState({ status: 'ready', events: response.data || [], error: '' }); })
        .catch(error => { if (!controller.signal.aborted && error?.name !== 'AbortError') setState({ status: 'error', events: [], error: error.message }); });
    }, 180);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [filters.category, filters.date, filters.communityId, query, retry]);
  return (
    <section className="events-screen" dir="rtl" aria-labelledby="events-title">
      <header className="events-header">
        <button type="button" className="events-back pressable" onClick={onBack}>العودة للرئيسية</button>
        <p className="stop-label">QUDSPATH EVENTS</p>
        <h1 id="events-title">فعاليات القدس</h1>
        <p>اكتشف اللقاءات الثقافية والجولات والأنشطة القريبة منك.</p>
        <label className="events-search"><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="ابحث بالاسم أو الموقع" /></label>
        <div className="events-filters" role="group" aria-label="تصفية الفعاليات">
          <select value={filters.category} onChange={event => setFilters(current => ({ ...current, category: event.target.value }))} aria-label="التصنيف">
            {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <select value={filters.communityId} onChange={event => setFilters(current => ({ ...current, communityId: event.target.value }))} aria-label="المجتمع">
            <option value="">كل المجتمعات</option>
            {communities.map(community => <option key={community.id} value={community.id}>{community.nameAr} · {communityCategoryLabel(community.category)}</option>)}
          </select>
          <select value={filters.date} onChange={event => setFilters(current => ({ ...current, date: event.target.value }))} aria-label="التاريخ">
            <option value="upcoming">القادمة</option><option value="all">كل الفعاليات</option><option value="past">المنتهية</option>
          </select>
        </div>
      </header>
      {state.status === 'loading' && <p className="events-state" role="status">جارٍ تحميل الفعاليات...</p>}
      {state.status === 'error' && <div className="events-state events-state--error" role="alert"><p>تعذر تحميل الفعاليات.</p><button type="button" className="events-secondary-button pressable" onClick={() => setRetry(value => value + 1)}>إعادة المحاولة</button></div>}
      {state.status === 'ready' && !state.events.length && <p className="events-state">لا توجد فعاليات مطابقة حالياً.</p>}
      {state.status === 'ready' && state.events.length > 0 && <div className="events-list">{state.events.map(event => <EventCard key={event.id} event={event} onOpen={() => onOpenEvent?.(event.id)} />)}</div>}
      {currentUser?.role === 'admin' && <p className="events-admin-hint">يمكنك إدارة الفعاليات من صفحة الملف الشخصي.</p>}
    </section>
  );
}

function EventCard({ event, onOpen }) {
  const past = isPast(event);
  return (
    <button type="button" className={`event-card pressable${past ? ' event-card--past' : ''}`} onClick={onOpen}>
      <span className="event-card__image">{event.coverImage ? <img src={event.coverImage} alt="" loading="lazy" /> : <span aria-hidden="true">القدس</span>}<span className="event-card__category">{categoryLabel(event.category)}</span></span>
      <span className="event-card__body"><strong>{event.titleAr}</strong>{event.titleEn && <small>{event.titleEn}</small>}<span>{formatDate(event.startsAt)}</span><span>{event.locationName}</span><em>{past ? 'انتهت الفعالية' : `${event.attendanceCount || 0} مهتم`}</em></span>
    </button>
  );
}

function EventDetails({ eventId, currentUser, onBack, onRequireAuth }) {
  const [state, setState] = useState({ status: 'loading', event: null, error: '' });
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading', event: null, error: '' });
    getEvent(eventId, { signal: controller.signal }).then(response => {
      if (!controller.signal.aborted) setState({ status: 'ready', event: response.data, error: '' });
    }).catch(error => {
      if (!controller.signal.aborted && error?.name !== 'AbortError') setState({ status: 'error', event: null, error: error.message });
    });
    return () => controller.abort();
  }, [eventId]);
  if (state.status === 'loading') return <section className="events-screen" dir="rtl"><p className="events-state" role="status">جارٍ تحميل تفاصيل الفعالية...</p></section>;
  if (state.status === 'error' || !state.event) return <section className="events-screen" dir="rtl"><button type="button" className="events-back pressable" onClick={onBack}>العودة للفعاليات</button><p className="events-state events-state--error" role="alert">تعذر تحميل تفاصيل الفعالية.</p></section>;
  const event = state.event;
  const past = isPast(event);
  const toggleAttendance = async () => {
    if (!currentUser) return onRequireAuth?.();
    if (past) return;
    setSaving(true); setActionError('');
    try {
      const response = event.isAttending ? await cancelEventAttendance(event.id) : await attendEvent(event.id);
      setState(current => ({ ...current, event: { ...current.event, isAttending: response.data.attending, attendanceCount: response.data.attendanceCount ?? current.event.attendanceCount } }));
    } catch (error) { setActionError(error.message || 'تعذر تحديث الحضور.'); } finally { setSaving(false); }
  };
  return (
    <section className="event-detail-screen" dir="rtl" aria-labelledby="event-detail-title">
      <button type="button" className="events-back pressable" onClick={onBack}>‹ العودة للفعاليات</button>
      {event.coverImage && <img className="event-detail-hero" src={event.coverImage} alt="" />}
      <div className="event-detail-content"><span className="event-detail-category">{categoryLabel(event.category)}</span><h1 id="event-detail-title">{event.titleAr}</h1>{event.titleEn && <p className="event-detail-en">{event.titleEn}</p>}<p className="event-detail-description">{event.descriptionAr}</p>
        <dl className="event-detail-meta"><div><dt>الموعد</dt><dd>{formatDate(event.startsAt)}<br />حتى {formatDate(event.endsAt)}</dd></div><div><dt>المكان</dt><dd>{event.locationName}<br />{event.address}</dd></div><div><dt>المنظم</dt><dd>{event.organizerName}</dd></div><div><dt>الحضور</dt><dd>{event.attendanceCount || 0}{event.capacity ? ` / ${event.capacity}` : ''}</dd></div></dl>
        {event.community && <section className="event-community" aria-labelledby="event-community-title"><p className="stop-label">المجتمع المحلي</p><h2 id="event-community-title">{event.community.nameAr}</h2><p>{event.community.descriptionAr}</p>{event.guide && <div className="event-guide"><strong>{event.guide.nameAr}</strong><span>{event.guide.bioAr}</span>{event.guide.languages?.length > 0 && <small>اللغات: {event.guide.languages.join('، ')}</small>}</div>}</section>}
        {past && <p className="event-ended" role="status">انتهت هذه الفعالية</p>}{actionError && <p className="events-error" role="alert">{actionError}</p>}
        <button type="button" className="builder-continue builder-continue--final pressable" disabled={saving || past} onClick={toggleAttendance}>{saving ? 'جارٍ الحفظ...' : event.isAttending ? 'إلغاء الحضور' : 'سأحضر'}</button>
        {event.ticketUrl && <a className="events-secondary-button events-link" href={event.ticketUrl} target="_blank" rel="noreferrer">معلومات التذاكر</a>}
      </div>
    </section>
  );
}
