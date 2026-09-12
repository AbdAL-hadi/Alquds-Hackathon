import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createAdminPlace,
  deleteOrArchiveAdminPlace,
  getAdminSummary,
  getDataQualityReport,
  listAdminPlaces,
  listAdminRoutes,
  publishAdminPlace,
  updateAdminPlace,
} from './adminApi.js';
import { apiClient, isHealthResponse } from './apiClient.js';
import { AppHeader } from './components.jsx';
import {
  archiveJourney,
  completeJourney,
  getJourney,
  getJourneyGuide,
  listJourneys,
  markStopVisited,
  previewJourney,
  saveJourney,
  skipStop,
  startJourney,
  updateJourneyProgress,
  updateJourneyStatus,
} from './journeyApi.js';
import {
  AdminPage,
  AboutPage,
  AuthPage,
  ExplorePage,
  GuidePage,
  HomePage,
  MyJourneysPage,
  PassportPage,
  PlaceDetailsPage,
  PlannerPage,
  ProfilePage,
  SavedPlacesPage,
  JourneyResultsPage,
  adminFormFromPlace,
  blankAdminForm,
  defaultJourneyForm,
  errorMessage,
  makeAdminPayload,
} from './pages.jsx';
import { getPassport, recalculatePassport } from './passportApi.js';
import { getPlace, listPlaces } from './placesApi.js';
import { SESSION_ID } from './format.js';
import './styles.css';

function readSavedPlaces() {
  try {
    const parsed = JSON.parse(localStorage.getItem('qudspath.savedPlaces') || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function currentRoute() {
  return `${window.location.pathname}${window.location.search}` || '/';
}

function routePath(route) {
  return route.split('?')[0] || '/';
}

function queryParams(route) {
  return new URLSearchParams(route.split('?')[1] || '');
}

function App() {
  const [route, setRoute] = useState(currentRoute());
  const path = routePath(route);
  const query = queryParams(route);

  const [health, setHealth] = useState({ loading: true, ready: false, message: '' });
  const [places, setPlaces] = useState([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState('');
  const [placeDetails, setPlaceDetails] = useState(null);
  const [placeDetailsLoading, setPlaceDetailsLoading] = useState(false);
  const [placeDetailsError, setPlaceDetailsError] = useState('');
  const [savedPlaceIds, setSavedPlaceIds] = useState(readSavedPlaces);

  const [journeyForm, setJourneyForm] = useState(defaultJourneyForm);
  const [preview, setPreview] = useState(null);
  const [savedJourney, setSavedJourney] = useState(null);
  const [journeyError, setJourneyError] = useState('');
  const [journeyLoading, setJourneyLoading] = useState(false);
  const [journeySaving, setJourneySaving] = useState(false);
  const [journeys, setJourneys] = useState([]);
  const [journeysLoading, setJourneysLoading] = useState(false);
  const [journeysError, setJourneysError] = useState('');
  const [selectedJourney, setSelectedJourney] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [statusLoading, setStatusLoading] = useState(false);
  const [guide, setGuide] = useState(null);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState('');
  const [achievement, setAchievement] = useState('');

  const [passport, setPassport] = useState(null);
  const [passportLoading, setPassportLoading] = useState(false);
  const [passportError, setPassportError] = useState('');

  const [adminSummary, setAdminSummary] = useState(null);
  const [adminQuality, setAdminQuality] = useState(null);
  const [adminPlaces, setAdminPlaces] = useState([]);
  const [adminRoutes, setAdminRoutes] = useState([]);
  const [adminForm, setAdminForm] = useState(blankAdminForm);
  const [adminToken, setAdminToken] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminSaving, setAdminSaving] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');

  function navigate(next) {
    window.history.pushState(null, '', next);
    setRoute(currentRoute());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  useEffect(() => {
    const onPop = () => setRoute(currentRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function checkHealth() {
      try {
        const data = await apiClient('/health', { signal: controller.signal });
        setHealth({ loading: false, ready: isHealthResponse(data) && data.status === 'ready', message: '' });
      } catch (error) {
        if (!controller.signal.aborted) setHealth({ loading: false, ready: false, message: error.status === 503 ? 'Database unavailable' : error.message });
      }
    }
    void checkHealth();
    return () => controller.abort();
  }, []);

  async function loadPlaces(filters = {}) {
    setPlacesLoading(true);
    setPlacesError('');
    try {
      const response = await listPlaces(filters);
      setPlaces(response.data);
    } catch (error) {
      setPlacesError(errorMessage(error));
    } finally {
      setPlacesLoading(false);
    }
  }

  useEffect(() => {
    void loadPlaces({ category: query.get('category') || '', interest: query.get('interest') || '' });
  }, [route]);

  async function loadPlaceDetails(id) {
    setPlaceDetailsLoading(true);
    setPlaceDetailsError('');
    setPlaceDetails(null);
    try {
      const response = await getPlace(id);
      setPlaceDetails(response.data);
    } catch (error) {
      setPlaceDetailsError(errorMessage(error));
    } finally {
      setPlaceDetailsLoading(false);
    }
  }

  useEffect(() => {
    const match = path.match(/^\/places\/([^/]+)$/);
    if (match) void loadPlaceDetails(decodeURIComponent(match[1]));
  }, [path]);

  function toggleSavedPlace(id) {
    setSavedPlaceIds(current => {
      const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id];
      localStorage.setItem('qudspath.savedPlaces', JSON.stringify(next));
      return next;
    });
  }

  async function handlePreview(event) {
    event?.preventDefault();
    setJourneyLoading(true);
    setJourneyError('');
    setSavedJourney(null);
    try {
      const response = await previewJourney({ ...journeyForm, sessionId: SESSION_ID });
      setPreview(response.data);
      navigate('/journey');
    } catch (error) {
      setJourneyError(errorMessage(error));
    } finally {
      setJourneyLoading(false);
    }
  }

  async function handleSaveJourney() {
    setJourneySaving(true);
    setJourneyError('');
    try {
      const response = await saveJourney({ ...journeyForm, sessionId: SESSION_ID });
      const details = await getJourney(response.data.id);
      setSavedJourney(details.data);
      setSelectedJourney(details.data);
      setPreview(null);
      await loadJourneys();
      navigate('/journeys');
    } catch (error) {
      setJourneyError(errorMessage(error));
    } finally {
      setJourneySaving(false);
    }
  }

  async function loadJourneys() {
    setJourneysLoading(true);
    setJourneysError('');
    try {
      const response = await listJourneys({ sessionId: SESSION_ID });
      setJourneys(response.data);
    } catch (error) {
      setJourneysError(errorMessage(error));
    } finally {
      setJourneysLoading(false);
    }
  }

  useEffect(() => { void loadJourneys(); }, []);

  async function openJourney(id) {
    setDetailsLoading(true);
    setJourneysError('');
    try {
      const response = await getJourney(id);
      setSelectedJourney(response.data);
    } catch (error) {
      setJourneysError(errorMessage(error));
    } finally {
      setDetailsLoading(false);
    }
  }

  async function changeJourneyStatus(id, status) {
    setStatusLoading(true);
    setJourneysError('');
    try {
      const response = status === 'archived' ? await archiveJourney(id) : await updateJourneyStatus(id, status);
      setSelectedJourney(response.data);
      await loadJourneys();
    } catch (error) {
      setJourneysError(errorMessage(error));
    } finally {
      setStatusLoading(false);
    }
  }

  async function openGuide(id, start = false) {
    setGuideLoading(true);
    setGuideError('');
    setAchievement('');
    try {
      const response = start ? await startJourney(id) : await getJourneyGuide(id);
      setGuide(response.data);
      const details = await getJourney(id);
      setSelectedJourney(details.data);
      await loadJourneys();
      navigate('/journey/active');
    } catch (error) {
      setGuideError(errorMessage(error));
      navigate('/journey/active');
    } finally {
      setGuideLoading(false);
    }
  }

  async function actOnGuide(action, stopId) {
    if (!guide?.journey?.id) return;
    setGuideLoading(true);
    setGuideError('');
    try {
      const response = action === 'visit'
        ? await markStopVisited(guide.journey.id, stopId)
        : action === 'skip'
          ? await skipStop(guide.journey.id, stopId)
          : action === 'next'
            ? await updateJourneyProgress(guide.journey.id, { currentStopIndex: Math.min((guide.journey.progress.currentStopIndex || 0) + 1, Math.max((guide.journey.totalStops || 1) - 1, 0)) })
            : await completeJourney(guide.journey.id);
      setGuide(response.data);
      const earned = [
        ...(response.data.achievements?.earned || []),
        ...(response.data.completionAchievements?.earned || []),
      ];
      setAchievement(earned.length ? `طابع جديد: ${earned.map(item => item.title).join(', ')}` : '');
      if (earned.length) await loadPassport(true);
      await loadJourneys();
    } catch (error) {
      setGuideError(errorMessage(error));
    } finally {
      setGuideLoading(false);
    }
  }

  async function loadPassport(recalculate = false) {
    setPassportLoading(true);
    setPassportError('');
    try {
      const response = recalculate
        ? await recalculatePassport({ sessionId: SESSION_ID })
        : await getPassport({ sessionId: SESSION_ID });
      setPassport(response.data);
    } catch (error) {
      setPassportError(errorMessage(error));
    } finally {
      setPassportLoading(false);
    }
  }

  useEffect(() => { void loadPassport(); }, []);

  async function loadAdmin() {
    setAdminLoading(true);
    setAdminError('');
    try {
      const [summary, quality, placeList, routeList] = await Promise.all([
        getAdminSummary(),
        getDataQualityReport(),
        listAdminPlaces(),
        listAdminRoutes(),
      ]);
      setAdminSummary(summary.data);
      setAdminQuality(quality.data);
      setAdminPlaces(placeList.data);
      setAdminRoutes(routeList.data);
    } catch (error) {
      setAdminError(errorMessage(error));
    } finally {
      setAdminLoading(false);
    }
  }

  useEffect(() => {
    if (path.startsWith('/admin')) void loadAdmin();
  }, [path]);

  useEffect(() => {
    const match = path.match(/^\/admin\/places\/([^/]+)\/edit$/);
    if (!match || !adminPlaces.length) return;
    const place = adminPlaces.find(item => item.id === decodeURIComponent(match[1]));
    if (place && adminForm.id !== place.id) setAdminForm(adminFormFromPlace(place));
  }, [path, adminPlaces, adminForm.id]);

  const adminWriteOptions = useMemo(() => adminToken ? { headers: { 'X-Admin-Token': adminToken } } : {}, [adminToken]);

  async function saveAdminPlace(event) {
    event.preventDefault();
    setAdminSaving(true);
    setAdminError('');
    setAdminSuccess('');
    try {
      if (adminForm.id) await updateAdminPlace(adminForm.id, makeAdminPayload(adminForm), adminWriteOptions);
      else await createAdminPlace(makeAdminPayload(adminForm), adminWriteOptions);
      setAdminSuccess(adminForm.id ? 'تم تحديث المكان.' : 'تم إنشاء المكان.');
      setAdminForm(blankAdminForm());
      await loadAdmin();
      navigate('/admin/places');
    } catch (error) {
      setAdminError(errorMessage(error));
    } finally {
      setAdminSaving(false);
    }
  }

  async function publishAdmin(id, published) {
    setAdminError('');
    setAdminSuccess('');
    try {
      await publishAdminPlace(id, published, adminWriteOptions);
      setAdminSuccess(published ? 'تم النشر.' : 'تم إلغاء النشر.');
      await loadAdmin();
      await loadPlaces();
    } catch (error) {
      setAdminError(errorMessage(error));
    }
  }

  async function archiveAdmin(id) {
    setAdminError('');
    setAdminSuccess('');
    if (!window.confirm('أرشفة هذا المكان؟ سيختفي من الأماكن العامة والتخطيط.')) return;
    try {
      await deleteOrArchiveAdminPlace(id, adminWriteOptions);
      setAdminSuccess('تمت الأرشفة.');
      await loadAdmin();
      await loadPlaces();
    } catch (error) {
      setAdminError(errorMessage(error));
    }
  }

  function editAdmin(place) {
    setAdminForm(adminFormFromPlace(place));
    navigate(`/admin/places/${place.id}/edit`);
  }

  function adminSection() {
    if (path === '/admin/places') return 'places';
    if (path === '/admin/places/new') return 'new';
    if (/^\/admin\/places\/[^/]+\/edit$/.test(path)) return 'edit';
    if (path === '/admin/content') return 'content';
    if (path === '/admin/sources') return 'sources';
    if (path === '/admin/quality') return 'quality';
    return 'overview';
  }

  const activeJourney = savedJourney || preview;
  const placeFilters = { category: query.get('category') || '', interest: query.get('interest') || '' };

  let page;
  if (path === '/') page = <HomePage places={places} placesLoading={placesLoading} onNavigate={navigate} onOpenPlace={id => navigate(`/places/${id}`)} />;
  else if (path === '/about') page = <AboutPage />;
  else if (path === '/places') page = <ExplorePage places={places} loading={placesLoading} error={placesError} filters={placeFilters} onFilters={filters => navigate(`/places?${new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString()}`)} onRetry={() => loadPlaces(placeFilters)} onOpenPlace={id => navigate(`/places/${id}`)} savedIds={savedPlaceIds} onToggleSave={toggleSavedPlace} />;
  else if (/^\/places\/[^/]+$/.test(path)) page = <PlaceDetailsPage place={placeDetails} loading={placeDetailsLoading} error={placeDetailsError} onRetry={() => loadPlaceDetails(path.split('/').pop())} onBack={() => navigate('/places')} saved={placeDetails ? savedPlaceIds.includes(placeDetails.id) : false} onToggleSave={toggleSavedPlace} />;
  else if (path === '/planner') page = <PlannerPage form={journeyForm} preview={preview} loading={journeyLoading} saving={journeySaving} error={journeyError} onChange={(name, value) => { setJourneyForm(current => ({ ...current, [name]: value })); setSavedJourney(null); }} onPreview={handlePreview} onSave={handleSaveJourney} onNavigate={navigate} />;
  else if (path === '/journey') page = <JourneyResultsPage journey={activeJourney} saving={journeySaving} onSave={handleSaveJourney} onModify={() => navigate('/planner')} onStart={openGuide} />;
  else if (path === '/journey/active') page = <GuidePage guide={guide} loading={guideLoading} error={guideError} achievement={achievement} onVisit={stopId => actOnGuide('visit', stopId)} onSkip={stopId => actOnGuide('skip', stopId)} onNext={() => actOnGuide('next')} onComplete={() => actOnGuide('complete')} onBack={() => navigate('/journeys')} />;
  else if (path === '/journeys') page = <MyJourneysPage journeys={journeys} selected={selectedJourney} loading={journeysLoading} detailsLoading={detailsLoading} statusLoading={statusLoading} error={journeysError} onRefresh={loadJourneys} onOpen={openJourney} onStatus={changeJourneyStatus} onStart={openGuide} />;
  else if (path === '/saved') page = <SavedPlacesPage places={places} savedIds={savedPlaceIds} onOpenPlace={id => navigate(`/places/${id}`)} onToggleSave={toggleSavedPlace} />;
  else if (path === '/profile') page = <ProfilePage />;
  else if (path === '/signin') page = <AuthPage mode="signin" onGuest={() => navigate('/planner')} />;
  else if (path === '/register') page = <AuthPage mode="register" onGuest={() => navigate('/planner')} />;
  else if (path === '/forgot-password') page = <AuthPage mode="forgot" onGuest={() => navigate('/planner')} />;
  else if (path === '/reset-password') page = <AuthPage mode="reset" onGuest={() => navigate('/planner')} />;
  else if (path === '/passport') page = <PassportPage passport={passport} loading={passportLoading} error={passportError} onRefresh={() => loadPassport(true)} />;
  else if (path.startsWith('/admin')) page = <AdminPage section={adminSection()} summary={adminSummary} quality={adminQuality} places={adminPlaces} routes={adminRoutes} form={adminForm} adminToken={adminToken} loading={adminLoading} saving={adminSaving} error={adminError} success={adminSuccess} onNavigate={navigate} onRefresh={loadAdmin} onForm={(name, value) => setAdminForm(current => ({ ...current, [name]: value }))} onAdminToken={setAdminToken} onEdit={editAdmin} onSave={saveAdminPlace} onPublish={publishAdmin} onArchive={archiveAdmin} />;
  else page = <AuthPage mode="signin" onGuest={() => navigate('/')} />;

  return (
    <div className="app" dir="rtl">
      <AppHeader route={path} health={health} onNavigate={navigate} />
      {health.message && <div className="global-alert">{health.message}</div>}
      {page}
      <footer className="app-footer">
        <span dir="ltr">QudsPath</span>
        <span>واجهة Desktop فقط · بيانات تجريبية واضحة المصدر · لا أسرار في الواجهة</span>
      </footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
