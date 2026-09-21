import { useState } from 'react';
import { saveTrip } from './tripApi.js';
import { localizedValue } from './services/text.js';

const INTERESTS = [
  ['history', 'History'], ['islamic', 'Islamic Heritage'], ['christian', 'Christian Heritage'],
  ['jewish', 'Jewish Heritage'], ['markets', 'Markets'], ['crafts', 'Crafts'],
  ['food', 'Food'], ['culture', 'Culture'], ['architecture', 'Architecture'],
  ['photography', 'Photography'], ['hidden', 'Hidden Jerusalem'], ['walking', 'Walking'],
];

const today = () => new Date().toISOString().slice(0, 10);

export default function TripPlanner({ identity, initialTrip = null, onBack, onSaved, onOpenDay }) {
  const [step, setStep] = useState(initialTrip ? 'overview' : 'stay');
  const [form, setForm] = useState({ days: 3, arrivalDate: today(), budget: 1800, hours: 6, pace: 'balanced', startLocation: 'Damascus Gate', mode: 'automatic' });
  const [interests, setInterests] = useState(['history', 'islamic', 'markets', 'food']);
  const [customDays, setCustomDays] = useState({});
  const [openDay, setOpenDay] = useState(1);
  const [trip, setTrip] = useState(initialTrip);
  const [error, setError] = useState('');

  const toggle = (value, day = null) => {
    if (day) {
      setCustomDays(current => {
        const values = current[day] || [];
        return { ...current, [day]: values.includes(value) ? values.filter(item => item !== value) : [...values, value] };
      });
    } else setInterests(values => values.includes(value) ? values.filter(item => item !== value) : [...values, value]);
  };

  const generate = async () => {
    setError('');
    setStep('generating');
    try {
      const payload = {
        days: Number(form.days),
        arrivalDate: form.arrivalDate,
        totalBudgetMinor: Math.round(Number(form.budget) * 100),
        currency: 'ILS',
        availableHoursPerDay: Number(form.hours),
        mode: form.mode,
        interests,
        customDays: form.mode === 'custom' ? Array.from({ length: Number(form.days) }, (_, index) => ({ day: index + 1, interests: customDays[index + 1] || [] })) : undefined,
        pace: form.pace,
        preferredLanguage: 'ar',
        startLocation: form.startLocation || 'Damascus Gate',
      };
      const response = await saveTrip(payload, identity);
      setTrip(response.data);
      onSaved?.(response.data);
      setStep('overview');
    } catch (caught) {
      setError(caught.message || 'Could not build your trip. Please review your preferences.');
      setStep('interests');
    }
  };

  if (step === 'generating') return <Generating />;
  if (step === 'overview' && trip) return <TripOverview trip={trip} onBack={onBack} onOpenDay={onOpenDay} />;

  return (
    <section className="trip-planner" aria-labelledby="trip-title">
      <header className="trip-planner__header">
        <button type="button" className="builder-back pressable" onClick={step === 'stay' ? onBack : () => setStep(step === 'style' ? 'stay' : 'style')}>‹ <span>Back</span></button>
        <span>{step === 'stay' ? '1' : step === 'style' ? '2' : '3'} / 3</span>
      </header>

      {step === 'stay' && <StayForm form={form} setForm={setForm} />}
      {step === 'style' && <StyleForm form={form} setForm={setForm} />}
      {step === 'interests' && <InterestForm form={form} interests={interests} customDays={customDays} openDay={openDay} setOpenDay={setOpenDay} toggle={toggle} />}

      {error && <p className="trip-error" role="alert">{error}</p>}
      <footer className="builder-footer trip-planner__footer">
        <button type="button" className="builder-continue builder-continue--final pressable" disabled={!canContinue(step, form, interests, customDays)} onClick={() => step === 'stay' ? setStep('style') : step === 'style' ? setStep('interests') : generate()}>
          {step === 'interests' ? 'Build my Jerusalem trip' : 'Continue'}
        </button>
      </footer>
    </section>
  );
}

function StayForm({ form, setForm }) {
  const field = (key, value) => setForm(current => ({ ...current, [key]: value }));
  return <div className="trip-planner__content">
    <p className="stop-label">Plan your stay</p>
    <h1 id="trip-title">Your Jerusalem stay,<br /><em>beautifully planned.</em></h1>
    <label className="trip-field"><span>How many days?</span><input type="number" min="1" max="10" value={form.days} onChange={event => field('days', event.target.value)} /></label>
    <label className="trip-field"><span>Arrival date</span><input type="date" min={today()} value={form.arrivalDate} onChange={event => field('arrivalDate', event.target.value)} /></label>
    <label className="trip-field"><span>Total trip budget</span><span className="trip-money"><b>₪</b><input type="number" min="1" value={form.budget} onChange={event => field('budget', event.target.value)} /><small>ILS</small></span></label>
    <label className="trip-field"><span>Hours available each day</span><input type="range" min="1" max="12" value={form.hours} onChange={event => field('hours', event.target.value)} /><strong>{form.hours} hours</strong></label>
    <label className="trip-field"><span>Starting area</span><input type="text" maxLength="120" value={form.startLocation} onChange={event => field('startLocation', event.target.value)} /></label>
    <div className="trip-field"><span>Preferred pace</span><div className="trip-segmented">{['relaxed', 'balanced', 'intensive'].map(value => <button type="button" key={value} className={form.pace === value ? 'active' : ''} onClick={() => field('pace', value)}>{value}</button>)}</div></div>
  </div>;
}

function StyleForm({ form, setForm }) {
  return <div className="trip-planner__content">
    <p className="stop-label">Planning style</p><h1 id="trip-title">How should QudsPath<br /><em>plan your stay?</em></h1>
    <button type="button" className={`trip-style-card${form.mode === 'automatic' ? ' active' : ''}`} onClick={() => setForm(current => ({ ...current, mode: 'automatic' }))}><span>✦</span><strong>Automatic Plan</strong><p>Let QudsPath design the best experience for every day.</p></button>
    <button type="button" className={`trip-style-card${form.mode === 'custom' ? ' active' : ''}`} onClick={() => setForm(current => ({ ...current, mode: 'custom' }))}><span>☷</span><strong>Custom Plan</strong><p>Choose what you want to experience on each day.</p></button>
  </div>;
}

function InterestForm({ form, interests, customDays, openDay, setOpenDay, toggle }) {
  return <div className="trip-planner__content">
    <p className="stop-label">Your interests</p><h1 id="trip-title">What would you love<br /><em>to discover?</em></h1>
    {form.mode === 'automatic' ? <InterestChips selected={interests} onToggle={toggle} /> : <div className="trip-days-editor">{Array.from({ length: Number(form.days) }, (_, index) => index + 1).map(day => <article key={day} className="trip-day-editor"><button type="button" onClick={() => setOpenDay(openDay === day ? null : day)}><strong>Day {day}</strong><small>{(customDays[day] || []).length ? `${customDays[day].length} selected` : 'Choose interests'}</small><span>{openDay === day ? '−' : '+'}</span></button>{openDay === day && <InterestChips selected={customDays[day] || []} onToggle={value => toggle(value, day)} />}</article>)}</div>}
  </div>;
}

function InterestChips({ selected, onToggle }) {
  return <div className="trip-interest-grid">{INTERESTS.map(([value, label]) => <button type="button" key={value} className={selected.includes(value) ? 'active' : ''} onClick={() => onToggle(value)}>{selected.includes(value) && '✓ '}{label}</button>)}</div>;
}

function Generating() {
  const stages = ['Understanding your preferences', 'Grouping nearby experiences', 'Finding your best stay', 'Balancing your budget', 'Building your Jerusalem itinerary'];
  return <section className="trip-generating" role="status"><span className="trip-generating__mark">✦</span><p className="stop-label">QudsPath AI</p><h1>Building your<br /><em>Jerusalem story</em></h1><div>{stages.map((stage, index) => <p key={stage} style={{ animationDelay: `${index * .35}s` }}><i />{stage}</p>)}</div></section>;
}

function TripOverview({ trip, onBack, onOpenDay }) {
  const money = value => value === null || value === undefined ? 'Unknown' : `₪${Math.round(value / 100).toLocaleString()}`;
  return <section className="trip-overview">
    <header><button type="button" className="builder-back pressable" onClick={onBack}>‹ <span>Home</span></button><p className="stop-label">Your Jerusalem trip</p><h1>{trip.numberOfDays} Days in<br /><em>Jerusalem</em></h1><div className="trip-overview__facts"><span>{new Date(trip.arrivalDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><span>{money(trip.totalBudgetMinor)} budget</span><span>{trip.plannerSource === 'ai' ? 'AI planned' : 'Smart plan'}</span></div></header>
    <div className="trip-overview__content">
      {trip.hotelRecommendation ? <article className="trip-hotel"><p className="stop-label">Recommended stay</p><h2>{localizedValue(trip.hotelRecommendation.name, 'en')}</h2><p>{trip.nights} nights · {money(trip.hotelRecommendation.costMinorEstimate)}</p><small>{trip.hotelRecommendation.explanation}</small></article> : <p className="trip-notice">No validated hotel is currently available. Your daily plan is ready.</p>}
      <div className="trip-day-list">{trip.days.map(day => {
        const restaurant = trip.restaurantRecommendations.find(item => item.day === day.day)?.recommendation;
        return <article className="trip-day-card" key={day.day}><div className="trip-day-card__number"><span>Day</span><strong>{String(day.day).padStart(2, '0')}</strong></div><div><p className="stop-label">{day.dayLabel || `Day ${day.day}`}</p><h2>{day.journeyTitle || day.journey?.journeyTitle || `${day.dayLabel || `Day ${day.day}`} — ${day.theme}`}</h2><p><b>{day.journey?.orderedStops?.length || 0} experiences</b> · {formatMinutes(day.journey?.estimatedTotalDurationMinutes)} · {day.journey?.distanceMeters ? `${(day.journey.distanceMeters / 1000).toFixed(1)} km` : 'Estimated route'} · {money(day.journey?.estimatedCostMinor || 0)}</p>{restaurant && <small>Meal nearby: <b>{localizedValue(restaurant.name, 'en')}</b></small>}<button type="button" onClick={() => onOpenDay?.(day)}>View {day.dayLabel || `Day ${day.day}`} Journey →</button></div></article>;
      })}</div>
      <section className="trip-budget"><p className="stop-label">Budget overview</p><h2>{money(trip.budgetSummary.estimatedTripCostMinor)}</h2><small>{trip.budgetSummary.hasUnknownCosts ? `Known attraction costs; ${trip.budgetSummary.unknownCostCategories.join(' and ')} prices are unavailable.` : 'Estimated trip total'}</small><dl><div><dt>Accommodation</dt><dd>{money(trip.budgetSummary.estimatedAccommodationCostMinor)}</dd></div><div><dt>Food</dt><dd>{money(trip.budgetSummary.estimatedFoodCostMinor)}</dd></div><div><dt>Experiences</dt><dd>{money(trip.budgetSummary.estimatedAttractionCostMinor)}</dd></div><div><dt>Remaining</dt><dd>{money(trip.budgetSummary.remainingBudgetMinor)}</dd></div></dl></section>
      {trip.warnings?.length > 0 && <details className="trip-warnings"><summary>Planning notes ({trip.warnings.length})</summary>{trip.warnings.map(warning => <p key={warning}>{warning}</p>)}</details>}
    </div>
  </section>;
}

function canContinue(step, form, interests, customDays) {
  if (step === 'stay') return Number(form.days) >= 1 && Number(form.days) <= 10 && form.arrivalDate && Number(form.budget) > 0 && Number(form.hours) > 0;
  if (step === 'style') return true;
  if (form.mode === 'automatic') return interests.length > 0;
  return Array.from({ length: Number(form.days) }, (_, index) => customDays[index + 1]?.length > 0).every(Boolean);
}

function formatMinutes(value) {
  if (!value) return 'Estimated time';
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${hours ? `${hours}h ` : ''}${minutes ? `${minutes}m` : ''}`.trim();
}
