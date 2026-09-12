import React from 'react';
import { dateText, localName, minutes, money, optionalText, statusLabels } from './format.js';

const categoryLabels = {
  landmark: 'معلم',
  market: 'سوق',
  religious: 'ديني',
  museum: 'متحف',
  viewpoint: 'نقطة مشاهدة',
};

function categoryLabel(value) {
  return categoryLabels[value] || value || 'غير معروف';
}

export function AppHeader({ route, health, onNavigate }) {
  const isAdmin = route.startsWith('/admin');
  const nav = isAdmin ? [
    ['/admin', 'نظرة عامة'],
    ['/admin/places', 'الأماكن'],
    ['/admin/content', 'المحتوى'],
    ['/admin/sources', 'المصادر'],
    ['/admin/quality', 'الجودة'],
  ] : [
    ['/', 'الرئيسية'],
    ['/places', 'استكشف'],
    ['/planner', 'خطط رحلتك'],
    ['/journeys', 'رحلاتي'],
  ];
  return (
    <header className="app-header">
      <button type="button" className="brand-button" onClick={() => onNavigate('/')}>
        <span className="brand-copy"><strong dir="ltr">{isAdmin ? 'QudsPath Admin' : 'QudsPath'}</strong></span>
      </button>
      <nav className="desktop-nav" aria-label="التنقل الرئيسي">
        {nav.map(([path, label]) => (
          <button key={path} type="button" className={route === path || (path !== '/' && route.startsWith(path)) ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate(path)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        <button type="button" className="language-pill" disabled>AR | EN</button>
        {!isAdmin && <button type="button" className="profile-dot" onClick={() => onNavigate('/signin')}>ب</button>}
        {isAdmin && <span className={health.ready ? 'health-dot good' : 'health-dot bad'}>{health.loading ? 'API' : health.ready ? 'API' : 'API'}</span>}
      </div>
    </header>
  );
}

export function PageShell({ eyebrow, title, intro, actions, children, wide = false }) {
  return (
    <main className={wide ? 'page-shell wide' : 'page-shell'}>
      <section className="page-heading">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1>{title}</h1>
          {intro && <p className="lead">{intro}</p>}
        </div>
        {actions && <div className="heading-actions">{actions}</div>}
      </section>
      {children}
    </main>
  );
}

export function Card({ children, className = '' }) {
  return <section className={`card ${className}`.trim()}>{children}</section>;
}

export function EmptyState({ title = 'لا توجد بيانات', message, action }) {
  return <div className="state-card"><h2>{title}</h2>{message && <p>{message}</p>}{action}</div>;
}

export function ErrorState({ title = 'تعذر التحميل', message, onRetry }) {
  return <div className="state-card error-state"><h2>{title}</h2><p>{message}</p>{onRetry && <button type="button" className="secondary-button" onClick={onRetry}>إعادة المحاولة</button>}</div>;
}

export function LoadingSkeleton({ rows = 3 }) {
  return <div className="skeleton-stack" aria-busy="true">{Array.from({ length: rows }).map((_, index) => <span key={index} className="skeleton-line" />)}</div>;
}

export function StatusBadge({ children, tone = 'neutral' }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function DataModeBadge({ mode }) {
  const label = mode === 'verified' ? 'Verified' : mode === 'demo' ? 'Demo' : 'Unknown';
  return <StatusBadge tone={mode === 'verified' ? 'success' : mode === 'demo' ? 'warning' : 'neutral'}>{label}</StatusBadge>;
}

export function Notice({ type = 'info', title, items, children }) {
  if (!children && (!items || !items.length)) return null;
  return (
    <div className={`notice ${type}`}>
      {title && <strong>{title}</strong>}
      {children}
      {items?.length > 0 && <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>}
    </div>
  );
}

export function Field({ label, children }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function FilterChip({ selected, children, ...props }) {
  return <button type="button" className={selected ? 'filter-chip selected' : 'filter-chip'} {...props}>{children}</button>;
}

export function SummaryMetric({ label, value, hint }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong>{hint && <small>{hint}</small>}</div>;
}

export function PlaceCard({ place, saved, onOpen, onToggleSave }) {
  return (
    <article className="place-card">
      <div className="place-art" aria-hidden="true"><span>صورة المكان</span></div>
      <div className="place-card-body">
        <div className="card-topline"><DataModeBadge mode={place.dataMode} /><StatusBadge>{place.category}</StatusBadge></div>
        <h2>{localName(place.name)}</h2>
        <p>{localName(place.description)}</p>
        <div className="meta-grid">
          <span>{categoryLabel(place.category)}</span>
          <span>{minutes(place.visitMinutes)}</span>
          <span>{place.wheelchairFriendly === true ? 'وصول ميسر' : place.wheelchairFriendly === false ? 'وصول غير مؤكد' : 'وصول غير معروف'}</span>
        </div>
        <div className="card-actions">
          <button type="button" className="text-button" onClick={() => onOpen(place.id)}>عرض التفاصيل</button>
          {onToggleSave && <button type="button" className={saved ? 'heart-button saved' : 'heart-button'} onClick={() => onToggleSave(place.id)} aria-label={saved ? 'إزالة الحفظ' : 'حفظ'}>{saved ? '♥' : '♡'}</button>}
        </div>
      </div>
    </article>
  );
}

export function JourneyCard({ journey, onOpen, onStatus }) {
  return (
    <article className={journey.status === 'archived' ? 'journey-card archived' : 'journey-card'}>
      <div>
        <StatusBadge tone={journey.status === 'completed' ? 'success' : journey.status === 'archived' ? 'neutral' : 'warning'}>{statusLabels[journey.status] || journey.status}</StatusBadge>
        <h2>{journey.title || 'رحلة محفوظة'}</h2>
        <p>أُنشئت {dateText(journey.createdAt)}</p>
      </div>
      <div className="meta-grid">
        <span>{journey.stopsCount} توقفات</span>
        <span>{minutes(journey.estimatedTotalDurationMinutes)}</span>
        <span>{money(journey.estimatedCostMinor, journey.currency)}</span>
        <span>{journey.warningsCount} تنبيهات</span>
      </div>
      <div className="card-actions">
        <button type="button" className="secondary-button" onClick={() => onOpen(journey.id)}>فتح التفاصيل</button>
        {journey.status !== 'archived' && <button type="button" className="ghost-button" onClick={() => onStatus(journey.id, 'active')}>نشطة</button>}
        {journey.status !== 'archived' && <button type="button" className="ghost-button" onClick={() => onStatus(journey.id, 'completed')}>مكتملة</button>}
        {journey.status !== 'archived' && <button type="button" className="danger-button" onClick={() => onStatus(journey.id, 'archived')}>أرشفة</button>}
      </div>
    </article>
  );
}

export function JourneyTimeline({ journey }) {
  if (!journey?.orderedStops?.length) return <EmptyState title="لا توجد توقفات" message="لا تحتوي الرحلة على توقفات قابلة للعرض." />;
  return (
    <ol className="timeline">
      {journey.orderedStops.map((stop, index) => (
        <li key={`${stop.placeId}-${index}`}>
          <span className="timeline-index">{index + 1}</span>
          <div>
            <h3>{localName(stop.name)}</h3>
            <p>{categoryLabel(stop.category)} · زيارة تقديرية {minutes(stop.visitMinutesEstimate)} · حركة {minutes(stop.travelFromPreviousMinutesEstimate)}</p>
            {stop.accessibilityNotes?.length > 0 && <small>{stop.accessibilityNotes.join(' ')}</small>}
            {stop.estimateNotes?.length > 0 && <small>{stop.estimateNotes.join(' ')}</small>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PlaceFacts({ place }) {
  const items = [
    ['مدة الزيارة', minutes(place.visitMinutes)],
    ['التكلفة', money(place.costMinor, place.currency)],
    ['ساعات العمل', place.openingHours ? JSON.stringify(place.openingHours) : 'غير معروف'],
    ['الوصول بالكراسي', place.wheelchairFriendly === null || place.wheelchairFriendly === undefined ? 'غير معروف' : place.wheelchairFriendly ? 'متاح' : 'غير متاح'],
    ['مسار بلا درجات', place.stepFree === null || place.stepFree === undefined ? 'غير معروف' : place.stepFree ? 'متاح' : 'غير متاح'],
    ['الأثر المحلي', place.localImpact ? optionalText(place.localImpactCategory, 'غير مصنف') : 'غير متاح'],
  ];
  return <dl className="fact-grid">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
