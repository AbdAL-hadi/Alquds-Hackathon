import React, { useMemo, useState } from 'react';
import {
  Card,
  DataModeBadge,
  EmptyState,
  ErrorState,
  Field,
  FilterChip,
  JourneyCard,
  JourneyTimeline,
  LoadingSkeleton,
  Notice,
  PageShell,
  PlaceCard,
  PlaceFacts,
  StatusBadge,
  SummaryMetric,
} from './components.jsx';
import {
  accessibilityOptions,
  categories,
  dateText,
  errorMessage,
  interests,
  localName,
  minutes,
  money,
  optionalText,
  paceOptions,
  statusLabels,
  todayIso,
  toggle,
} from './format.js';

const emptyAdminForm = {
  id: '',
  slug: '',
  nameEn: '',
  nameAr: '',
  descriptionEn: '',
  descriptionAr: '',
  category: 'landmark',
  interests: ['walking', 'culture'],
  visitMinutes: '20',
  costMinor: '',
  currency: 'ILS',
  longitude: '35.23500',
  latitude: '31.77600',
  openingHours: '',
  timezone: 'Asia/Jerusalem',
  wheelchairFriendly: '',
  stepFree: '',
  accessibilityNotes: '',
  localImpactCategory: '',
  localTipEn: '',
  localTipAr: '',
  published: false,
  guideLanguage: 'en',
  guideShortText: '',
  guideStoryText: '',
};

const categoryLabels = Object.fromEntries(categories.map(([value, ar]) => [value, ar]));
const categoryLabel = value => categoryLabels[value] || value || 'غير معروف';

export function defaultJourneyForm() {
  return {
    selectedDate: todayIso(),
    startLocation: 'Damascus Gate',
    availableHours: 4,
    budget: 50,
    preferredLanguage: 'ar',
    interests: ['walking', 'culture'],
    accessibilityRequirements: [],
    pace: 'balanced',
  };
}

export function blankAdminForm() {
  return { ...emptyAdminForm, interests: [...emptyAdminForm.interests] };
}

export function HomePage({ places, placesLoading, onNavigate, onOpenPlace }) {
  const featured = places.slice(0, 3);
  return (
    <main className="home-page">
      <section className="hero">
        <div className="hero-panel" aria-label="Jerusalem panoramic image placeholder">
          <span>صورة بانورامية للمدينة</span>
        </div>
        <div className="hero-copy">
          <h1>اكتشف القدس بطريقتك</h1>
          <p>خطط رحلة ثقافية تناسب وقتك واهتماماتك وميزانيتك، مع وضوح حالة المصادر والمعلومات.</p>
          <div className="hero-actions">
            <button type="button" className="primary-button" onClick={() => onNavigate('/planner')}>خطط رحلتي</button>
            <button type="button" className="secondary-button" onClick={() => onNavigate('/places')}>استكشف الأماكن</button>
          </div>
        </div>
      </section>
      <section className="interest-band">
        <h2>اكتشف حسب اهتماماتك</h2>
        <div className="interest-grid">{interests.map(([value, ar]) => <button key={value} type="button" onClick={() => onNavigate(`/places?interest=${value}`)}>{ar}</button>)}</div>
      </section>
      <section className="section-row">
        <div className="section-title"><h2>أماكن مقترحة</h2></div>
        {placesLoading ? <LoadingSkeleton rows={3} /> : (
          <div className="place-grid">{featured.map(place => <PlaceCard key={place.id} place={place} onOpen={onOpenPlace} />)}</div>
        )}
      </section>
    </main>
  );
}

export function ExplorePage({ places, loading, error, filters, onFilters, onRetry, onOpenPlace, savedIds, onToggleSave }) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return places;
    return places.filter(place => `${place.slug} ${localName(place.name)} ${localName(place.description)} ${(place.interests || []).join(' ')}`.toLowerCase().includes(needle));
  }, [places, query]);
  return (
    <PageShell eyebrow="Explore" title="استكشف الأماكن" intro="فلترة وبحث فوق بيانات الأماكن المنشورة فقط. لا تظهر الأماكن المؤرشفة أو غير المنشورة.">
      <Card className="toolbar-card">
        <Field label="بحث داخل النتائج"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="اسم، وصف، اهتمام..." /></Field>
        <div className="filter-row">
          <span>الفئة</span>
          <FilterChip selected={!filters.category} onClick={() => onFilters({ ...filters, category: '' })}>الكل</FilterChip>
          {categories.map(([value, ar]) => <FilterChip key={value} selected={filters.category === value} onClick={() => onFilters({ ...filters, category: value })}>{ar}</FilterChip>)}
        </div>
        <div className="filter-row">
          <span>الاهتمام</span>
          <FilterChip selected={!filters.interest} onClick={() => onFilters({ ...filters, interest: '' })}>الكل</FilterChip>
          {interests.map(([value, ar]) => <FilterChip key={value} selected={filters.interest === value} onClick={() => onFilters({ ...filters, interest: value })}>{ar}</FilterChip>)}
        </div>
      </Card>
      <div className="result-count">{filtered.length} نتيجة</div>
      {loading && <LoadingSkeleton rows={4} />}
      {error && <ErrorState message={error} onRetry={onRetry} />}
      {!loading && !error && filtered.length === 0 && <EmptyState title="لا توجد نتائج" message="جرّب تغيير الفلاتر أو البحث." />}
      <div className="place-grid">{filtered.map(place => <PlaceCard key={place.id} place={place} saved={savedIds.includes(place.id)} onOpen={onOpenPlace} onToggleSave={onToggleSave} />)}</div>
    </PageShell>
  );
}

export function PlaceDetailsPage({ place, loading, error, onRetry, onBack, saved, onToggleSave }) {
  if (loading) return <PageShell title="تفاصيل المكان"><LoadingSkeleton rows={5} /></PageShell>;
  if (error) return <PageShell title="تفاصيل المكان"><ErrorState message={error} onRetry={onRetry} /></PageShell>;
  if (!place) return <PageShell title="تفاصيل المكان"><EmptyState title="المكان غير موجود" action={<button type="button" className="secondary-button" onClick={onBack}>العودة للاستكشاف</button>} /></PageShell>;
  return (
    <main className="place-details-page">
      <section className="details-hero-art"><span>صورة المكان</span></section>
      <div className="details-layout">
        <section className="details-copy">
          <h2>عن المكان</h2>
          <p>{localName(place.description)}</p>
          <h2>حقائق ومصادر</h2>
          {place.content?.length ? place.content.map(content => (
            <article className="content-block" key={content.id}>
              <h3>{content.shortText}</h3>
              <p>{content.detailedText}</p>
              {content.facts?.length > 0 && <ul>{content.facts.map((fact, index) => <li key={index}>{fact.text}</li>)}</ul>}
            </article>
          )) : <p className="muted">لا يوجد محتوى منشور لهذا المكان بعد.</p>}
          {place.sources?.length ? place.sources.map(source => (
            <article className="source-card" key={source.id}>
              <h3>{source.title}</h3>
              <p>{source.publisher || 'غير معروف'} · {source.permission || 'غير متاح'}</p>
              {source.url && <a href={source.url} target="_blank" rel="noreferrer">فتح المرجع</a>}
            </article>
          )) : <p className="muted">لا توجد مصادر عامة مرتبطة.</p>}
        </section>
        <section className="details-summary">
          <StatusBadge tone="warning">{place.dataMode === 'demo' ? 'محتوى تجريبي' : place.dataMode || 'Unknown'}</StatusBadge>
          <h1>{localName(place.name)}</h1>
          <p dir="ltr">{place.name?.en || 'Unknown'}</p>
          <strong>{categoryLabel(place.category)} · {minutes(place.visitMinutes)} · التكلفة: {money(place.costMinor, place.currency)}</strong>
          <div className="hero-actions">
            <button type="button" className="primary-button" onClick={() => onToggleSave(place.id)}>{saved ? 'إزالة من المحفوظات' : 'حفظ المكان'}</button>
            <button type="button" className="secondary-button" onClick={onBack}>العودة</button>
          </div>
          <h2>معلومات عملية</h2>
          <PlaceFacts place={place} />
          <div className="map-placeholder"><h3>مساحة خريطة مستقبلية</h3><p>{place.location?.coordinates?.join(', ') || 'غير متاحة'}</p></div>
        </section>
      </div>
    </main>
  );
}

export function PlannerPage({ form, preview, loading, saving, error, onChange, onPreview, onSave, onNavigate }) {
  const steps = ['الوقت', 'الاهتمامات', 'الميزانية', 'الوصول والوتيرة', 'المراجعة', 'التوليد'];
  return (
    <PageShell eyebrow="Journey Planner" title="خطط رحلتك" intro="الخطوة 2 من 5 — اختر اهتماماتك">
      <div className="planner-layout">
        <Card>
          <div className="stepper">{steps.map((step, index) => <span key={step} className={index < 5 ? 'active' : ''}>{index + 1}. {step}</span>)}</div>
          <form onSubmit={onPreview} className="planner-form">
            <div className="form-grid">
              <Field label="التاريخ"><input type="date" value={form.selectedDate} onChange={event => onChange('selectedDate', event.target.value)} required /></Field>
              <Field label="نقطة البداية"><input value={form.startLocation} onChange={event => onChange('startLocation', event.target.value)} required /></Field>
              <Field label="الساعات المتاحة"><input type="number" min="0.5" max="24" step="0.5" value={form.availableHours} onChange={event => onChange('availableHours', Number(event.target.value))} required /></Field>
              <Field label="الميزانية"><input type="number" min="0" step="1" value={form.budget} onChange={event => onChange('budget', Number(event.target.value))} required /></Field>
              <Field label="اللغة"><select value={form.preferredLanguage} onChange={event => onChange('preferredLanguage', event.target.value)}><option value="ar">العربية</option><option value="en">English</option></select></Field>
              <Field label="الوتيرة"><select value={form.pace} onChange={event => onChange('pace', event.target.value)}>{paceOptions.map(([value, ar, en]) => <option key={value} value={value}>{ar} / {en}</option>)}</select></Field>
            </div>
            <div className="filter-row block"><span>الاهتمامات</span>{interests.map(([value, ar]) => <FilterChip key={value} selected={form.interests.includes(value)} onClick={() => onChange('interests', toggle(form.interests, value))}>{ar}</FilterChip>)}</div>
            <div className="filter-row block"><span>الوصول</span>{accessibilityOptions.map(([value, ar]) => <FilterChip key={value} selected={form.accessibilityRequirements.includes(value)} onClick={() => onChange('accessibilityRequirements', toggle(form.accessibilityRequirements, value))}>{ar}</FilterChip>)}</div>
            {error && <Notice type="error">{error}</Notice>}
            <button type="submit" className="primary-button" disabled={loading}>{loading ? 'جاري التوليد...' : 'توليد المعاينة'}</button>
          </form>
        </Card>
        {preview ? <JourneyResultsPanel journey={preview} saving={saving} onSave={onSave} onModify={() => onNavigate('/planner')} /> : (
          <Card className="planner-summary-card">
            <h2>ملخص تفضيلاتك</h2>
            <p><strong>الوقت:</strong> {form.availableHours} ساعات</p>
            <p><strong>الميزانية:</strong> {form.budget ? `${form.budget}` : 'مرنة'}</p>
            <p><strong>الوتيرة:</strong> {paceOptions.find(([value]) => value === form.pace)?.[1] || 'عادية'}</p>
            <p><strong>إمكانية الوصول:</strong> {form.accessibilityRequirements.length ? 'مفضلة' : 'غير معروفة'}</p>
          </Card>
        )}
      </div>
    </PageShell>
  );
}

export function JourneyResultsPage({ journey, saving, onSave, onModify, onStart }) {
  return (
    <PageShell eyebrow="Journey Results" title="رحلتك المقترحة" intro="مسار تجريبي قابل للتعديل — المعلومات المجهولة تظهر بوضوح.">
      <JourneyResultsPanel journey={journey} saving={saving} onSave={onSave} onModify={onModify} onStart={onStart} />
    </PageShell>
  );
}

function JourneyResultsPanel({ journey, saving, onSave, onModify, onStart }) {
  if (!journey) return <Card className="state-card"><h2>لا توجد معاينة بعد</h2><p>ابدأ من صفحة التخطيط لتوليد مسار محفوظ أو قابل للحفظ.</p></Card>;
  return (
    <Card className="journey-result-card">
      <div className="metrics">
        <SummaryMetric label="التكلفة" value={money(journey.estimatedCostMinor, journey.currency)} />
        <SummaryMetric label="المشي" value={minutes(journey.estimatedWalkingTravelMinutes)} />
        <SummaryMetric label="المحطات" value={journey.orderedStops?.length || 0} />
        <SummaryMetric label="المدة" value={minutes(journey.estimatedTotalDurationMinutes)} />
      </div>
      <div className="journey-results-layout">
        <section className="journey-route-panel">
          <h2>المسار</h2>
          <JourneyTimeline journey={journey} />
        </section>
        <section>
          <div className="map-placeholder compact-map"><h3>مساحة الخريطة</h3><p>لا يوجد تكامل خرائط في هذا الإصدار.</p></div>
          <Notice type="warning" title="تنبيهات" items={journey.warnings || []} />
          <Notice type="error" title="تفضيلات غير مستوفاة" items={journey.unmetPreferences || []} />
        </section>
      </div>
      <div className="card-actions">
        {journey.status === 'preview' && <button type="button" className="primary-button" onClick={onSave} disabled={saving || !journey.orderedStops?.length}>{saving ? 'جاري الحفظ...' : 'حفظ الرحلة'}</button>}
        {journey.id && (journey.status === 'planned' || journey.status === 'active') && <button type="button" className="primary-button" onClick={() => onStart(journey.id, journey.status !== 'active')}>{journey.status === 'active' ? 'فتح الدليل' : 'بدء الرحلة'}</button>}
        <button type="button" className="secondary-button" onClick={onModify}>تعديل التفضيلات</button>
      </div>
    </Card>
  );
}

export function MyJourneysPage({ journeys, selected, loading, detailsLoading, statusLoading, error, onRefresh, onOpen, onStatus, onStart }) {
  return (
    <PageShell eyebrow="My Journeys" title="رحلاتي المحفوظة" intro="عرض ملخصات الرحلات المحفوظة وفتح التفاصيل وتحديث الحالة أو الأرشفة.">
      {error && <ErrorState message={error} onRetry={onRefresh} />}
      <div className="management-grid">
        <Card>
          <div className="panel-title"><h2>القائمة</h2><button type="button" className="secondary-button" onClick={onRefresh} disabled={loading}>تحديث</button></div>
          {loading && <LoadingSkeleton rows={4} />}
          {!loading && journeys.length === 0 && <EmptyState title="لا توجد رحلات" message="احفظ رحلة من صفحة التخطيط أولًا." />}
          <div className="journey-list">{journeys.map(journey => <JourneyCard key={journey.id} journey={journey} onOpen={onOpen} onStatus={onStatus} />)}</div>
        </Card>
        <Card className="details-card">
          {detailsLoading && <LoadingSkeleton rows={5} />}
          {!detailsLoading && !selected && <EmptyState title="تفاصيل الرحلة" message="اختر رحلة من القائمة لعرض التوقفات والتنبيهات." />}
          {!detailsLoading && selected && (
            <>
              <div className="panel-title"><div><StatusBadge>{statusLabels[selected.status]}</StatusBadge><h2>{selected.title || 'رحلة محفوظة'}</h2></div></div>
              <div className="metrics">
                <SummaryMetric label="المدة" value={minutes(selected.estimatedTotalDurationMinutes)} />
                <SummaryMetric label="الحركة" value={minutes(selected.estimatedWalkingTravelMinutes)} />
                <SummaryMetric label="التكلفة" value={money(selected.estimatedCostMinor, selected.currency)} />
              </div>
              <p className="muted">متطلبات الوصول: {selected.accessibilityRequirements?.length ? selected.accessibilityRequirements.join(', ') : 'لا توجد متطلبات خاصة'}</p>
              <Notice type="warning" title="تنبيهات" items={selected.warnings || []} />
              <div className="card-actions">
                {(selected.status === 'planned' || selected.status === 'active') && <button type="button" className="primary-button" onClick={() => onStart(selected.id, selected.status !== 'active')}>{selected.status === 'active' ? 'فتح الدليل' : 'بدء الرحلة'}</button>}
                {selected.status !== 'archived' && <button type="button" className="danger-button" onClick={() => onStatus(selected.id, 'archived')} disabled={statusLoading}>أرشفة</button>}
              </div>
              <JourneyTimeline journey={selected} />
            </>
          )}
        </Card>
      </div>
    </PageShell>
  );
}

export function GuidePage({ guide, loading, error, achievement, onVisit, onSkip, onNext, onComplete, onBack }) {
  const current = guide?.currentStop;
  return (
    <PageShell eyebrow="Living Guide" title={guide?.journey?.title || 'الدليل الحي'} intro="تقدم يدوي عبر توقفات الرحلة؛ لا يوجد GPS أو خرائط مباشرة.">
      {achievement && <Notice type="success">{achievement}</Notice>}
      {error && <ErrorState message={error} onRetry={onBack} />}
      {loading && !guide && <LoadingSkeleton rows={5} />}
      {guide && (
        <div className="guide-grid">
          <Card>
            <div className="metrics">
              <SummaryMetric label="التقدم" value={`${guide.journey.progressPercentage}%`} />
              <SummaryMetric label="المتبقي" value={minutes(guide.journey.estimatedRemainingDurationMinutes)} />
              <SummaryMetric label="تمت/تخطيت" value={`${guide.journey.visitedCount}/${guide.journey.skippedCount}`} />
            </div>
            {current ? (
              <article className="current-stop">
                <p className="eyebrow">التوقف الحالي</p>
                <h2>{localName(current.name)}</h2>
                <p>{current.guideContent?.shortDescription || 'لا يوجد نص إرشادي قصير لهذا التوقف.'}</p>
                {current.guideContent?.storyText && <p className="story">{current.guideContent.storyText}</p>}
                <Notice type="warning" title="ملاحظات الوصول" items={current.accessibilityNotes || []} />
                <div className="card-actions">
                  <button type="button" className="primary-button" disabled={loading} onClick={() => onVisit(current.placeId)}>تمت الزيارة</button>
                  <button type="button" className="secondary-button" disabled={loading} onClick={() => onSkip(current.placeId)}>تخطي</button>
                  {guide.nextStop && <button type="button" className="ghost-button" disabled={loading} onClick={onNext}>التالي</button>}
                  <button type="button" className="danger-button" disabled={loading} onClick={onComplete}>إنهاء الرحلة</button>
                </div>
              </article>
            ) : <EmptyState title="لا يوجد توقف حالي" message="قد تكون الرحلة مكتملة أو لا تحتوي توقفات." />}
          </Card>
          <Card>
            <h2>السياق</h2>
            <p>{guide.nextStop ? `التالي: ${localName(guide.nextStop.name)}` : 'لا يوجد توقف تالٍ.'}</p>
            <Notice type="warning" title="تنبيهات الرحلة" items={guide.warnings || []} />
            <button type="button" className="secondary-button" onClick={onBack}>العودة إلى رحلاتي</button>
          </Card>
        </div>
      )}
    </PageShell>
  );
}

export function PassportPage({ passport, loading, error, onRefresh }) {
  const stamps = passport?.stamps || [];
  return (
    <PageShell eyebrow="Jerusalem Passport" title="جواز القدس" intro="طابع مكافآت خفيف مبني على زيارات الدليل اليدوية، وليس GPS أو مدفوعات.">
      {error && <ErrorState message={error} onRetry={onRefresh} />}
      {loading && <LoadingSkeleton rows={4} />}
      {passport && (
        <>
          <div className="metrics">
            <SummaryMetric label="الطوابع" value={stamps.length} />
            <SummaryMetric label="أماكن مزارة" value={passport.visitedPlacesCount || 0} />
            <SummaryMetric label="رحلات مكتملة" value={passport.completedJourneysCount || 0} />
            <SummaryMetric label="أثر محلي" value={passport.localImpact?.score || 0} />
          </div>
          <Card className="impact-card"><h2>الأثر المحلي</h2><p>{passport.localImpact?.message || 'ابدأ رحلة موجهة لبناء أثر محلي.'}</p></Card>
          <div className="passport-grid">{stamps.map(stamp => <article key={stamp.key} className="stamp-card"><span>{stamp.type}</span><h3>{stamp.title}</h3><p>{stamp.description}</p></article>)}</div>
          <Card><h2>التحديات</h2><div className="challenge-grid">{passport.challenges?.map(challenge => <article key={challenge.id} className={challenge.completed ? 'challenge complete' : 'challenge'}><h3>{challenge.title}</h3><p>{challenge.description}</p><strong>{challenge.value || 0}/{challenge.target}</strong></article>)}</div></Card>
        </>
      )}
    </PageShell>
  );
}

export function SavedPlacesPage({ places, savedIds, onOpenPlace, onToggleSave }) {
  const saved = places.filter(place => savedIds.includes(place.id));
  return (
    <PageShell eyebrow="Saved Places" title="الأماكن المحفوظة" intro="حفظ محلي داخل المتصفح فقط لأن backend المستخدمين غير موجود بعد.">
      {saved.length === 0 ? <EmptyState title="لا توجد أماكن محفوظة" message="احفظ مكانًا من صفحة الاستكشاف." /> : <div className="place-grid">{saved.map(place => <PlaceCard key={place.id} place={place} saved onOpen={onOpenPlace} onToggleSave={onToggleSave} />)}</div>}
    </PageShell>
  );
}

export function AboutPage() {
  return (
    <PageShell eyebrow="About" title="عن QudsPath" intro="QudsPath تطبيق ويب عملي لتخطيط يوم ثقافي في القدس اعتمادًا على بيانات محفوظة محليًا في النظام.">
      <div className="details-layout">
        <Card>
          <h2>ما الذي يفعله؟</h2>
          <p>يعرض الأماكن المنشورة، يولد رحلة يومية حسب تفضيلات المستخدم، يحفظ الرحلات، يدعم دليلًا يدويًا أثناء الرحلة، ويعرض جواز القدس للأثر المحلي التعليمي.</p>
          <h2>ما الذي لا يفعله؟</h2>
          <p>لا يستخدم AI، لا يستدعي خرائط خارجية، لا يدعي معرفة بيانات غير موجودة، ولا يقدم مصادقة حقيقية حتى الآن.</p>
        </Card>
        <Card>
          <h2>نزاهة البيانات</h2>
          <p>القيم غير المعروفة تبقى غير معروفة. سجلات Demo تظهر كـDemo ولا تُعرض كحقائق موثقة.</p>
          <h2>حالة المصادقة</h2>
          <p>AUTH UI READY — BACKEND AUTH PENDING. يمكن استخدام التطبيق كضيف في هذا الإصدار.</p>
        </Card>
      </div>
    </PageShell>
  );
}

export function AuthPage({ mode, onGuest }) {
  const titles = { signin: 'تسجيل الدخول', register: 'إنشاء حساب', forgot: 'استعادة كلمة المرور', reset: 'إعادة تعيين كلمة المرور' };
  return (
    <PageShell eyebrow="AUTH UI READY — BACKEND AUTH PENDING" title={titles[mode]} intro="واجهة جاهزة بصريًا فقط. لا يوجد backend مصادقة، ولا يتم تخزين كلمات مرور أو رموز وهمية.">
      <Card className="auth-card">
        <div className="form-grid">
          {mode === 'register' && <Field label="الاسم"><input placeholder="اسمك" /></Field>}
          <Field label="البريد الإلكتروني"><input type="email" placeholder="you@example.com" /></Field>
          {(mode === 'signin' || mode === 'register' || mode === 'reset') && <Field label="كلمة المرور"><input type="password" placeholder="••••••••" /></Field>}
        </div>
        <Notice type="warning">المصادقة غير مفعلة بعد. استخدم المتابعة كضيف للوصول لتجربة QudsPath.</Notice>
        <button type="button" className="primary-button" onClick={onGuest}>المتابعة كضيف</button>
      </Card>
    </PageShell>
  );
}

export function ProfilePage() {
  return (
    <PageShell eyebrow="Profile" title="الملف الشخصي" intro="UI-ready فقط إلى حين إضافة مصادقة وملف مستخدم في backend.">
      <Card>
        <div className="form-grid">
          <Field label="الاسم"><input value="ضيف QudsPath" disabled /></Field>
          <Field label="البريد"><input value="غير متاح" disabled /></Field>
          <Field label="اللغة المفضلة"><input value="العربية" disabled /></Field>
          <Field label="وتيرة المشي"><input value="متوازنة" disabled /></Field>
        </div>
        <Notice type="warning">الحفظ غير متاح لأن backend المستخدمين غير موجود في هذا الإصدار.</Notice>
      </Card>
    </PageShell>
  );
}

export function AdminPage(props) {
  const section = props.section || 'overview';
  return (
    <PageShell eyebrow="Admin" title={section === 'overview' ? 'لوحة الإدارة' : section === 'places' ? 'إدارة الأماكن' : section === 'quality' ? 'جودة البيانات' : section === 'sources' ? 'المصادر' : section === 'content' ? 'محرر المحتوى' : 'إنشاء / تعديل مكان'} intro={section === 'overview' ? 'عرض حالة بيانات QudsPath وإدارة محتوى الديمو بدون افتراضات غير موثقة.' : ''} wide>
      <div className="admin-shell">
        <aside className="admin-sidebar">
          {[
            ['overview', '/admin', 'نظرة عامة'],
            ['places', '/admin/places', 'الأماكن'],
            ['new', '/admin/places/new', 'إضافة مكان'],
            ['content', '/admin/content', 'المحتوى'],
            ['sources', '/admin/sources', 'المصادر'],
            ['quality', '/admin/quality', 'جودة البيانات'],
          ].map(([key, path, label]) => <button key={key} type="button" className={section === key ? 'active' : ''} onClick={() => props.onNavigate(path)}>{label}</button>)}
        </aside>
        <div className="admin-content">
          {props.error && <ErrorState message={props.error} onRetry={props.onRefresh} />}
          {props.success && <Notice type="success">{props.success}</Notice>}
          <Card className="admin-token-card"><Field label="رمز الإدارة لإجراءات الكتابة"><input type="password" value={props.adminToken} onChange={event => props.onAdminToken(event.target.value)} placeholder="مطلوب فقط إذا ADMIN_API_TOKEN مفعّل" /></Field></Card>
          {section === 'overview' && <AdminOverview {...props} />}
          {section === 'places' && <AdminPlaces {...props} />}
          {(section === 'new' || section === 'edit') && <AdminPlaceForm {...props} />}
          {section === 'content' && <AdminContent {...props} />}
          {section === 'sources' && <AdminSources />}
          {section === 'quality' && <AdminQuality {...props} />}
        </div>
      </div>
    </PageShell>
  );
}

function AdminOverview({ summary, quality, routes, loading, onRefresh, onNavigate }) {
  return (
    <section className="admin-overview-panel">
      <div className="metrics">
        <SummaryMetric label="الأماكن" value={summary?.totalPlaces || 0} />
        <SummaryMetric label="منشورة" value={summary?.publishedPlaces || 0} />
        <SummaryMetric label="Demo" value={summary?.totalPlaces || 0} />
        <SummaryMetric label="Verified" value={0} />
      </div>
      <h2>تنبيهات جودة البيانات</h2>
      <div className="quality-list">
        <article><h3>محتوى تجريبي</h3><p>{summary?.totalPlaces || 0} سجلات ما زالت Demo</p></article>
        <article><h3>ساعات غير متاحة</h3><p>{summary?.dataQualityWarningsCount || quality?.warningsCount || 0} تحذيرات تحتاج مراجعة</p></article>
        <article><h3>إمكانية وصول مجهولة</h3><p>{summary?.localImpactPlaces || 0} أماكن تحتاج تحقق</p></article>
      </div>
      <h2>إجراءات سريعة</h2>
      <div className="card-actions admin-quick-actions">
        <button type="button" className="primary-button" onClick={() => onNavigate('/admin/places/new')} disabled={loading}>إضافة مكان</button>
        <button type="button" className="ghost-button" onClick={onRefresh} disabled={loading}>مراجعة الجودة</button>
      </div>
      {routes.length > 0 && <div className="route-row">{routes.slice(0, 4).map(route => <span key={route.id}>{route.walkingMinutes} دقيقة · {route.distanceMeters}م</span>)}</div>}
    </section>
  );
}

function AdminPlaces({ places, loading, onEdit, onPublish, onArchive, onNavigate }) {
  const [query, setQuery] = useState('');
  const filtered = places.filter(place => `${place.slug} ${localName(place.name)} ${place.category}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <Card className="admin-list-card">
      <div className="panel-title"><h2>الأماكن</h2><button type="button" className="primary-button" onClick={() => onNavigate('/admin/places/new')}>إضافة مكان</button><Field label="بحث"><input value={query} onChange={event => setQuery(event.target.value)} placeholder="ابحث بالاسم أو slug..." /></Field></div>
      {loading && <LoadingSkeleton rows={4} />}
      <div className="admin-place-list">{filtered.map(place => (
        <article key={place.id} className={place.archived ? 'admin-row archived' : 'admin-row'}>
          <div><h3>{localName(place.name)}</h3><p>{categoryLabel(place.category)} · {place.published ? 'منشور' : 'غير منشور'} · {place.slug} · content {place.guideContentStatus}</p></div>
          <div className="card-actions">
            <button type="button" className="secondary-button" onClick={() => onEdit(place)}>تحرير</button>
            <button type="button" className="ghost-button" onClick={() => onPublish(place.id, !place.published)}>{place.published ? 'إلغاء النشر' : 'نشر'}</button>
            <button type="button" className="danger-button" onClick={() => onArchive(place.id)}>أرشفة</button>
          </div>
        </article>
      ))}</div>
    </Card>
  );
}

function AdminPlaceForm({ form, saving, onForm, onSave }) {
  return (
    <Card className="admin-form-card">
      <h2>{form.id ? 'تحرير مكان' : 'إضافة مكان'}</h2>
      <form className="admin-form" onSubmit={onSave}>
        <div className="form-grid">
          <Field label="Slug"><input value={form.slug} onChange={event => onForm('slug', event.target.value)} required /></Field>
          <Field label="Name EN"><input value={form.nameEn} onChange={event => onForm('nameEn', event.target.value)} required /></Field>
          <Field label="Name AR"><input value={form.nameAr} onChange={event => onForm('nameAr', event.target.value)} required /></Field>
          <Field label="Category"><select value={form.category} onChange={event => onForm('category', event.target.value)}>{categories.map(([value, ar]) => <option key={value} value={value}>{ar}</option>)}</select></Field>
          <Field label="Visit minutes"><input type="number" min="1" value={form.visitMinutes} onChange={event => onForm('visitMinutes', event.target.value)} /></Field>
          <Field label="Cost minor"><input type="number" min="0" value={form.costMinor} onChange={event => onForm('costMinor', event.target.value)} placeholder="اتركه فارغًا لغير معروف" /></Field>
          <Field label="Longitude"><input type="number" step="0.00001" value={form.longitude} onChange={event => onForm('longitude', event.target.value)} /></Field>
          <Field label="Latitude"><input type="number" step="0.00001" value={form.latitude} onChange={event => onForm('latitude', event.target.value)} /></Field>
          <Field label="Wheelchair"><select value={form.wheelchairFriendly} onChange={event => onForm('wheelchairFriendly', event.target.value)}><option value="">Unknown</option><option value="true">Yes</option><option value="false">No</option></select></Field>
          <Field label="Step-free"><select value={form.stepFree} onChange={event => onForm('stepFree', event.target.value)}><option value="">Unknown</option><option value="true">Yes</option><option value="false">No</option></select></Field>
          <Field label="Local impact"><select value={form.localImpactCategory} onChange={event => onForm('localImpactCategory', event.target.value)}><option value="">none</option><option value="food">food</option><option value="crafts">crafts</option><option value="market">market</option><option value="culture">culture</option><option value="heritage">heritage</option></select></Field>
          <Field label="Published"><select value={form.published ? 'yes' : 'no'} onChange={event => onForm('published', event.target.value === 'yes')}><option value="no">no</option><option value="yes">yes</option></select></Field>
        </div>
        <div className="filter-row block"><span>Interests</span>{interests.map(([value, ar]) => <FilterChip key={value} selected={form.interests.includes(value)} onClick={() => onForm('interests', toggle(form.interests, value))}>{ar}</FilterChip>)}</div>
        <Field label="Description EN"><textarea value={form.descriptionEn} onChange={event => onForm('descriptionEn', event.target.value)} /></Field>
        <Field label="Description AR"><textarea value={form.descriptionAr} onChange={event => onForm('descriptionAr', event.target.value)} /></Field>
        <Field label="Opening hours"><textarea value={form.openingHours} onChange={event => onForm('openingHours', event.target.value)} placeholder="اتركه فارغًا إن كان غير معروف" /></Field>
        <Field label="Accessibility notes"><textarea value={form.accessibilityNotes} onChange={event => onForm('accessibilityNotes', event.target.value)} /></Field>
        <Field label="Local tip EN"><textarea value={form.localTipEn} onChange={event => onForm('localTipEn', event.target.value)} /></Field>
        <Field label="Guide short text"><textarea value={form.guideShortText} onChange={event => onForm('guideShortText', event.target.value)} /></Field>
        <Field label="Guide story"><textarea value={form.guideStoryText} onChange={event => onForm('guideStoryText', event.target.value)} /></Field>
        <button type="submit" className="primary-button" disabled={saving}>{saving ? 'جاري الحفظ...' : form.id ? 'تحديث المكان' : 'إنشاء المكان'}</button>
      </form>
    </Card>
  );
}

function AdminContent({ places, onEdit }) {
  return (
    <Card className="admin-list-card">
      <h2>محرر المحتوى</h2>
      <Notice type="warning">لا يوجد endpoint مستقل للمحتوى بعد. التعديل يتم عبر حقول guideContent داخل نموذج المكان.</Notice>
      <div className="admin-place-list">{places.map(place => <article key={place.id} className="admin-row"><div><h3>{localName(place.name)}</h3><p>Content: {place.guideContentStatus} · {optionalText(place.guideContent?.language, 'no language')}</p></div><button type="button" className="secondary-button" onClick={() => onEdit(place)}>تحرير محتوى المكان</button></article>)}</div>
    </Card>
  );
}

function AdminSources() {
  return (
    <Card className="admin-list-card">
      <h2>المصادر</h2>
      <Notice type="warning">لا يوجد Admin Source API مستقل في هذا الإصدار. مصادر الأماكن تظهر في صفحة تفاصيل المكان العامة عندما تكون مرتبطة بالمحتوى المنشور.</Notice>
    </Card>
  );
}

function AdminQuality({ quality }) {
  const warnings = quality?.warnings || [];
  return (
    <Card className="admin-list-card">
      <h2>جودة البيانات</h2>
      {warnings.length === 0 ? <EmptyState title="لا توجد تحذيرات" message="الفحص الحالي لم يجد مشاكل جودة." /> : <div className="quality-list">{warnings.map((warning, index) => <article key={`${warning.type}-${index}`}><StatusBadge tone="warning">{warning.type}</StatusBadge><p>{warning.message}</p></article>)}</div>}
    </Card>
  );
}

export function makeAdminPayload(form) {
  const maybeBool = value => value === '' ? null : value === 'true';
  return {
    slug: form.slug,
    name: { en: form.nameEn, ar: form.nameAr },
    description: { en: form.descriptionEn || form.nameEn, ar: form.descriptionAr || form.nameAr },
    category: form.category,
    interests: form.interests,
    visitMinutes: Number(form.visitMinutes),
    costMinor: form.costMinor === '' ? null : Number(form.costMinor),
    currency: form.costMinor === '' ? null : form.currency,
    coordinates: [Number(form.longitude), Number(form.latitude)],
    openingHours: form.openingHours || null,
    timezone: form.timezone || 'Asia/Jerusalem',
    wheelchairFriendly: maybeBool(form.wheelchairFriendly),
    stepFree: maybeBool(form.stepFree),
    accessibilityNotes: form.accessibilityNotes || null,
    localImpact: Boolean(form.localImpactCategory),
    localImpactCategory: form.localImpactCategory || null,
    localTip: form.localTipEn || form.localTipAr ? { en: form.localTipEn, ar: form.localTipAr || form.localTipEn } : null,
    published: form.published,
    guideContent: {
      language: form.guideLanguage || 'en',
      shortText: form.guideShortText || form.descriptionEn || form.nameEn,
      detailedText: form.guideStoryText || form.descriptionEn || form.nameEn,
    },
  };
}

export function adminFormFromPlace(place) {
  return {
    id: place.id,
    slug: place.slug || '',
    nameEn: place.name?.en || '',
    nameAr: place.name?.ar || '',
    descriptionEn: place.description?.en || '',
    descriptionAr: place.description?.ar || '',
    category: place.category || 'landmark',
    interests: place.interests || [],
    visitMinutes: String(place.visitMinutes || 20),
    costMinor: place.costMinor === null || place.costMinor === undefined ? '' : String(place.costMinor),
    currency: place.currency || 'ILS',
    longitude: String(place.location?.coordinates?.[0] || 35.235),
    latitude: String(place.location?.coordinates?.[1] || 31.776),
    openingHours: place.openingHours ? JSON.stringify(place.openingHours) : '',
    timezone: place.timezone || 'Asia/Jerusalem',
    wheelchairFriendly: place.wheelchairFriendly === null || place.wheelchairFriendly === undefined ? '' : String(Boolean(place.wheelchairFriendly)),
    stepFree: place.stepFree === null || place.stepFree === undefined ? '' : String(Boolean(place.stepFree)),
    accessibilityNotes: place.accessibilityNotes || '',
    localImpactCategory: place.localImpactCategory || '',
    localTipEn: place.localTip?.en || '',
    localTipAr: place.localTip?.ar || '',
    published: Boolean(place.published),
    guideLanguage: place.guideContent?.language || 'en',
    guideShortText: place.guideContent?.shortText || '',
    guideStoryText: place.guideContent?.detailedText || '',
  };
}

export { errorMessage };
