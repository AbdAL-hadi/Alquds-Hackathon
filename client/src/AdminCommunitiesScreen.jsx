import { useEffect, useState } from 'react';
import {
  createAdminCommunity, createAdminGuide, deleteAdminCommunity, deleteAdminGuide, listAdminCommunities, listAdminGuides,
  updateAdminCommunity, updateAdminGuide,
} from './eventsApi.js';

const CATEGORIES = [['heritage-history', 'التراث والتاريخ'], ['arts-crafts', 'الفن والحرف'], ['food', 'الطعام والمأكولات'], ['families-children', 'العائلات والأطفال'], ['youth-students', 'الشباب والطلاب'], ['religious-paths', 'المسارات الدينية'], ['nature-adventures', 'الطبيعة والمغامرات'], ['other', 'أخرى']];
const COMMUNITY_EMPTY = { nameAr: '', nameEn: '', slug: '', descriptionAr: '', descriptionEn: '', category: 'heritage-history', coverImage: '', locationName: '', latitude: '', longitude: '', primaryGuideId: '' };
const GUIDE_EMPTY = { nameAr: '', nameEn: '', bioAr: '', bioEn: '', profileImage: '', languages: 'ar, en', expertise: '', communityId: '', contactPhone: '', contactEmail: '', isVerified: false, isActive: true };

function fromRecord(record, empty) { return Object.fromEntries(Object.keys(empty).map(key => [key, record?.[key] ?? empty[key]])); }
function listText(value) { return typeof value === 'string' ? value.split(',').map(item => item.trim()).filter(Boolean) : value || []; }

export default function AdminCommunitiesScreen({ onBack }) {
  const [state, setState] = useState({ status: 'loading', communities: [], guides: [], error: '' });
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const load = async () => {
    setState(current => ({ ...current, status: 'loading', error: '' }));
    try {
      const [communities, guides] = await Promise.all([listAdminCommunities({ limit: 50 }), listAdminGuides()]);
      setState({ status: 'ready', communities: communities.data || [], guides: guides.data || [], error: '' });
    } catch (error) { setState({ status: 'error', communities: [], guides: [], error: error.message }); }
  };
  useEffect(() => { void load(); }, []);
  const save = async (type, value) => {
    setSaving(true); setActionError('');
    try {
      const response = type === 'community'
        ? editing?.id ? await updateAdminCommunity(editing.id, value) : await createAdminCommunity(value)
        : editing?.id ? await updateAdminGuide(editing.id, value) : await createAdminGuide(value);
      setEditing(null);
      await load();
      return response;
    } catch (error) { setActionError(error.message || 'تعذر حفظ البيانات.'); return null; } finally { setSaving(false); }
  };
  const remove = async (type, item) => {
    if (!window.confirm(type === 'community' ? 'هل أنت متأكد من حذف المجتمع؟' : 'هل أنت متأكد من حذف المرشد؟')) return;
    try { if (type === 'community') await deleteAdminCommunity(item.id); else await deleteAdminGuide(item.id); await load(); }
    catch (error) { setActionError(error.message || 'تعذر الحذف.'); }
  };
  if (editing) return <AdminCommunityForm type={editing.type} initial={editing.id ? editing : null} communities={state.communities} guides={state.guides} saving={saving} error={actionError} onCancel={() => setEditing(null)} onSave={value => save(editing.type, value)} />;
  return <section className="admin-events-screen" dir="rtl" aria-labelledby="admin-communities-title">
    <header className="admin-events-header"><button type="button" className="events-back pressable" onClick={onBack}>العودة للملف</button><p className="stop-label">ADMIN</p><h1 id="admin-communities-title">المجتمعات والمرشدون</h1><div className="admin-community-create-actions"><button type="button" className="builder-continue builder-continue--final pressable" onClick={() => setEditing({ type: 'community', ...COMMUNITY_EMPTY })}>مجتمع جديد</button><button type="button" className="events-secondary-button pressable" onClick={() => setEditing({ type: 'guide', ...GUIDE_EMPTY, communityId: state.communities[0]?.id || '' })}>مرشد جديد</button></div></header>
    {actionError && <p className="events-error" role="alert">{actionError}</p>}{state.status === 'loading' && <p className="events-state" role="status">جارٍ التحميل...</p>}{state.status === 'error' && <div className="events-state events-state--error" role="alert"><p>تعذر تحميل المجتمعات.</p><button type="button" className="events-secondary-button pressable" onClick={() => void load()}>إعادة المحاولة</button></div>}
    {state.status === 'ready' && <><div className="admin-community-list"><h2>المجتمعات</h2>{state.communities.map(community => <article className="admin-event-row" key={community.id}><div><strong>{community.nameAr}</strong><span>{community.slug} · {community.guide?.nameAr || 'بدون مرشد أساسي'}</span></div><div className="admin-event-actions"><button type="button" className="pressable" onClick={() => setEditing({ type: 'community', ...community })}>تعديل</button><button type="button" className="pressable admin-event-delete" onClick={() => void remove('community', community)}>حذف</button></div></article>)}</div><div className="admin-community-list"><h2>المرشدون</h2>{state.guides.map(guide => <article className="admin-event-row" key={guide.id}><div><strong>{guide.nameAr}</strong><span>{guide.bioAr}</span></div><div className="admin-event-actions"><button type="button" className="pressable" onClick={() => setEditing({ type: 'guide', ...guide, languages: guide.languages?.join(', ') || '', expertise: guide.expertise?.join(', ') || '' })}>تعديل</button><button type="button" className="pressable admin-event-delete" onClick={() => void remove('guide', guide)}>حذف</button></div></article>)}</div></>}
  </section>;
}

function AdminCommunityForm({ type, initial, communities, guides, saving, error, onCancel, onSave }) {
  const empty = type === 'community' ? COMMUNITY_EMPTY : GUIDE_EMPTY;
  const [form, setForm] = useState(() => fromRecord(initial, empty));
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const submit = event => {
    event.preventDefault();
    const payload = { ...form };
    if (type === 'community') Object.assign(payload, { primaryGuideId: form.primaryGuideId || null, latitude: form.latitude === '' ? null : Number(form.latitude), longitude: form.longitude === '' ? null : Number(form.longitude), coverImage: form.coverImage || null, nameEn: form.nameEn || null, descriptionEn: form.descriptionEn || null });
    else Object.assign(payload, { languages: listText(form.languages), expertise: listText(form.expertise), communityId: form.communityId, profileImage: form.profileImage || null, nameEn: form.nameEn || null, bioEn: form.bioEn || null, contactPhone: form.contactPhone || null, contactEmail: form.contactEmail || null });
    void onSave(payload);
  };
  const isCommunity = type === 'community';
  return <section className="admin-event-form" dir="rtl" aria-labelledby="admin-community-form-title"><button type="button" className="events-back pressable" onClick={onCancel}>إلغاء</button><h1 id="admin-community-form-title">{isCommunity ? (initial?.id ? 'تعديل المجتمع' : 'مجتمع جديد') : (initial?.id ? 'تعديل المرشد' : 'مرشد جديد')}</h1>{error && <p className="events-error" role="alert">{error}</p>}<form onSubmit={submit}>{(isCommunity ? [['nameAr', 'الاسم بالعربية', true], ['nameEn', 'الاسم بالإنجليزية'], ['slug', 'الرابط المختصر', true], ['descriptionAr', 'الوصف بالعربية', true], ['descriptionEn', 'الوصف بالإنجليزية'], ['locationName', 'الموقع', true], ['coverImage', 'رابط الصورة']] : [['nameAr', 'اسم المرشد', true], ['nameEn', 'الاسم بالإنجليزية'], ['bioAr', 'نبذة المرشد', true], ['bioEn', 'النبذة بالإنجليزية'], ['profileImage', 'رابط الصورة'], ['contactPhone', 'الهاتف'], ['contactEmail', 'البريد الإلكتروني']]).map(([key, label, required]) => <label key={key}>{label}{key.includes('description') || key.includes('bio') ? <textarea rows="3" value={form[key]} required={required} onChange={event => set(key, event.target.value)} /> : <input value={form[key]} required={required} onChange={event => set(key, event.target.value)} />}</label>)}{isCommunity ? <><label>التصنيف<select value={form.category} onChange={event => set('category', event.target.value)}>{CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>المرشد الأساسي<select value={form.primaryGuideId || ''} onChange={event => set('primaryGuideId', event.target.value)}><option value="">بدون مرشد حالياً</option>{guides.map(guide => <option key={guide.id} value={guide.id}>{guide.nameAr}</option>)}</select></label><div className="admin-event-form-grid"><label>خط العرض<input type="number" step="any" value={form.latitude} onChange={event => set('latitude', event.target.value)} /></label><label>خط الطول<input type="number" step="any" value={form.longitude} onChange={event => set('longitude', event.target.value)} /></label></div></> : <><label>المجتمع<select required value={form.communityId} onChange={event => set('communityId', event.target.value)}><option value="">اختر مجتمعاً</option>{communities.map(community => <option key={community.id} value={community.id}>{community.nameAr}</option>)}</select></label><label>اللغات (افصل بفاصلة)<input value={form.languages} onChange={event => set('languages', event.target.value)} /></label><label>الخبرات (افصل بفاصلة)<input value={form.expertise} onChange={event => set('expertise', event.target.value)} /></label><label className="admin-checkbox-label"><input type="checkbox" checked={form.isVerified} onChange={event => set('isVerified', event.target.checked)} /> مرشد موثق</label></>}<button type="submit" className="builder-continue builder-continue--final pressable" disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button></form></section>;
}
