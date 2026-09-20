import { useEffect, useMemo, useState } from 'react';
import { archiveAdminEvent, cancelAdminEvent, createAdminEvent, deleteAdminEvent, listAdminEvents, listCommunities, publishAdminEvent, updateAdminEvent } from './eventsApi.js';

const CATEGORIES = [['cultural', 'ثقافي'], ['religious', 'ديني'], ['historical', 'تاريخي'], ['food', 'طعام'], ['workshop', 'ورشة'], ['festival', 'مهرجان'], ['walking-tour', 'جولة مشي'], ['other', 'أخرى']];
const EMPTY = { titleAr: '', titleEn: '', descriptionAr: '', category: 'cultural', communityId: '', coverImage: '', locationName: '', address: '', latitude: '', longitude: '', startsAt: '', endsAt: '', organizerName: '', organizerContact: '', ticketUrl: '', price: '', capacity: '' };
const toInputDate = value => value ? new Date(value).toISOString().slice(0, 16) : '';
const fromEvent = event => Object.fromEntries(Object.keys(EMPTY).map(key => [key, ['startsAt', 'endsAt'].includes(key) ? toInputDate(event?.[key]) : (event?.[key] ?? '')]));

export default function AdminEventsScreen({ onBack }) {
  const [state, setState] = useState({ status: 'loading', events: [], error: '' });
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [retry, setRetry] = useState(0);
  const [communities, setCommunities] = useState([]);
  const load = async () => {
    setState(current => ({ ...current, status: 'loading', error: '' }));
    try { const response = await listAdminEvents({ status: filter === 'all' ? '' : filter, q: query }); setState({ status: 'ready', events: response.data || [], error: '' }); }
    catch (error) { setState({ status: 'error', events: [], error: error.message }); }
  };
  useEffect(() => { void load(); listCommunities({ limit: 50 }).then(response => setCommunities(response.data || [])).catch(() => {}); }, [filter, retry]);
  const visibleEvents = useMemo(() => state.events, [state.events]);
  const save = async event => {
    setSaving(true); setActionError('');
    try {
      const response = editing?.id ? await updateAdminEvent(editing.id, event) : await createAdminEvent(event);
      setEditing(null); setState(current => ({ ...current, events: editing?.id ? current.events.map(item => item.id === response.data.id ? response.data : item) : [response.data, ...current.events] }));
    } catch (error) { setActionError(error.message || 'تعذر حفظ الفعالية.'); } finally { setSaving(false); }
  };
  const transition = async (event, action) => {
    setActionError('');
    try {
      const response = await ({ publish: publishAdminEvent, cancel: cancelAdminEvent, archive: archiveAdminEvent }[action])(event.id);
      setState(current => ({ ...current, events: current.events.map(item => item.id === event.id ? response.data : item) }));
    } catch (error) { setActionError(error.message || 'تعذر تحديث حالة الفعالية.'); }
  };
  const remove = async event => {
    if (!window.confirm('هل أنت متأكد من حذف هذه الفعالية؟')) return;
    try { await deleteAdminEvent(event.id); setState(current => ({ ...current, events: current.events.filter(item => item.id !== event.id) })); } catch (error) { setActionError(error.message || 'تعذر حذف الفعالية.'); }
  };
  if (editing) return <EventForm initial={editing.id ? editing : null} communities={communities} saving={saving} error={actionError} onCancel={() => setEditing(null)} onSave={save} />;
  return (
    <section className="admin-events-screen" dir="rtl" aria-labelledby="admin-events-title">
      <header className="admin-events-header"><button type="button" className="events-back pressable" onClick={onBack}>العودة للملف</button><p className="stop-label">ADMIN</p><h1 id="admin-events-title">إدارة الفعاليات</h1><button type="button" className="builder-continue builder-continue--final pressable" onClick={() => { setActionError(''); setEditing({ ...EMPTY }); }}>فعالية جديدة</button></header>
      <div className="admin-events-toolbar"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="ابحث في الفعاليات" aria-label="بحث الفعاليات" /><select value={filter} onChange={event => setFilter(event.target.value)} aria-label="فلترة الحالة"><option value="all">كل الحالات</option><option value="draft">مسودة</option><option value="published">منشورة</option><option value="cancelled">ملغاة</option><option value="archived">مؤرشفة</option></select><button type="button" className="events-secondary-button pressable" onClick={() => void load()}>بحث</button></div>
      {actionError && <p className="events-error" role="alert">{actionError}</p>}{state.status === 'loading' && <p className="events-state" role="status">جارٍ تحميل الفعاليات...</p>}{state.status === 'error' && <div className="events-state events-state--error" role="alert"><p>تعذر تحميل قائمة الفعاليات.</p><button type="button" className="events-secondary-button pressable" onClick={() => setRetry(value => value + 1)}>إعادة المحاولة</button></div>}{state.status === 'ready' && !visibleEvents.length && <p className="events-state">لا توجد فعاليات.</p>}
      <div className="admin-event-list">{visibleEvents.map(event => <article className="admin-event-row" key={event.id}><div><strong>{event.titleAr}</strong><span>{event.locationName} · {new Date(event.startsAt).toLocaleDateString('ar')}</span><small>{statusLabel(event.status)} · {event.attendanceCount || 0} حاضر</small></div><div className="admin-event-actions"><button type="button" className="pressable" onClick={() => setEditing(event)}>تعديل</button>{event.status !== 'published' && event.status !== 'archived' && <button type="button" className="pressable" onClick={() => void transition(event, 'publish')}>نشر</button>}{event.status === 'published' && <button type="button" className="pressable" onClick={() => void transition(event, 'cancel')}>إلغاء</button>}{event.status !== 'archived' && <button type="button" className="pressable" onClick={() => void transition(event, 'archive')}>أرشفة</button>}<button type="button" className="pressable admin-event-delete" onClick={() => void remove(event)}>حذف</button></div></article>)}</div>
    </section>
  );
}

function statusLabel(status) { return ({ draft: 'مسودة', published: 'منشورة', cancelled: 'ملغاة', archived: 'مؤرشفة' })[status] || status; }

function EventForm({ initial, communities, saving, error, onCancel, onSave }) {
  const [form, setForm] = useState(() => fromEvent(initial));
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const submit = event => { event.preventDefault(); onSave({ ...form, communityId: form.communityId || null, latitude: Number(form.latitude), longitude: Number(form.longitude), price: form.price === '' ? null : Number(form.price), capacity: form.capacity === '' ? null : Number(form.capacity), startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(), coverImage: form.coverImage || null, titleEn: form.titleEn || null, organizerContact: form.organizerContact || null, ticketUrl: form.ticketUrl || null }); };
  return <section className="admin-event-form" dir="rtl" aria-labelledby="event-form-title"><button type="button" className="events-back pressable" onClick={onCancel}>إلغاء</button><h1 id="event-form-title">{initial?.id ? 'تعديل فعالية' : 'فعالية جديدة'}</h1>{error && <p className="events-error" role="alert">{error}</p>}<form onSubmit={submit}>{[['titleAr', 'العنوان بالعربية', true], ['titleEn', 'العنوان بالإنجليزية'], ['descriptionAr', 'الوصف بالعربية', true], ['locationName', 'اسم الموقع', true], ['address', 'العنوان', true], ['organizerName', 'اسم المنظم', true], ['organizerContact', 'بيانات التواصل'], ['coverImage', 'رابط صورة الغلاف'], ['ticketUrl', 'رابط التذاكر']].map(([key, label, required]) => <label key={key}>{label}{key === 'descriptionAr' ? <textarea value={form[key]} required={required} onChange={event => set(key, event.target.value)} rows="3" /> : <input value={form[key]} required={required} onChange={event => set(key, event.target.value)} />}</label>)}<label>التصنيف<select value={form.category} onChange={event => set('category', event.target.value)}>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>المجتمع المحلي<select value={form.communityId} onChange={event => set('communityId', event.target.value)}><option value="">بدون مجتمع، تبقى كمسودة</option>{communities.map(community => <option key={community.id} value={community.id}>{community.nameAr}</option>)}</select></label><div className="admin-event-form-grid"><label>خط العرض<input type="number" min="-90" max="90" step="any" required value={form.latitude} onChange={event => set('latitude', event.target.value)} /></label><label>خط الطول<input type="number" min="-180" max="180" step="any" required value={form.longitude} onChange={event => set('longitude', event.target.value)} /></label><label>يبدأ في<input type="datetime-local" required value={form.startsAt} onChange={event => set('startsAt', event.target.value)} /></label><label>ينتهي في<input type="datetime-local" required value={form.endsAt} onChange={event => set('endsAt', event.target.value)} /></label><label>السعر<input type="number" min="0" step="0.01" value={form.price} onChange={event => set('price', event.target.value)} /></label><label>السعة<input type="number" min="1" step="1" value={form.capacity} onChange={event => set('capacity', event.target.value)} /></label></div><button type="submit" className="builder-continue builder-continue--final pressable" disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ المسودة'}</button></form></section>;
}
