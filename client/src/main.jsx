import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import AccountAccessScreen from './AccountAccessScreen.jsx';
import { createRoot } from 'react-dom/client';
import BottomNav from './BottomNav.jsx';
import HomeScreen from './HomeScreen.jsx';
import JourneyBuilderStep1 from './JourneyBuilderStep1.jsx';
import JourneyBuilderStep2 from './JourneyBuilderStep2.jsx';
import JourneyBuilderStep4 from './JourneyBuilderStep4.jsx';
import JourneyBuilderStep5 from './JourneyBuilderStep5.jsx';
import JourneyGenerating from './JourneyGenerating.jsx';
import JourneyRecommendation from './JourneyRecommendation.jsx';
import JourneyOverview from './JourneyOverview.jsx';
import ActiveJourney from './ActiveJourney.jsx';
import StopExperience from './StopExperience.jsx';
import JourneyComplete from './JourneyComplete.jsx';
import PassportScreen from './PassportScreen.jsx';
import ProfileScreen from './ProfileScreen.jsx';
import ExploreScreen from './ExploreScreen.jsx';
import PlaceDetail from './PlaceDetail.jsx';
import JourneyUpdated from './JourneyUpdated.jsx';
import JourneyScreen from './JourneyScreen.jsx';
import TripPlanner from './TripPlanner.jsx';
import GuideDashboard from './GuideDashboard.jsx';
import GuideRouteEditor from './GuideRouteEditor.jsx';
import QudsStates from './QudsStates.jsx';
import FeedScreen from './FeedScreen.jsx';
import MapScreen from './MapScreen.jsx';
import EventsScreen from './EventsScreen.jsx';
import AdminEventsScreen from './AdminEventsScreen.jsx';
import AdminCommunitiesScreen from './AdminCommunitiesScreen.jsx';
import VideoLibrary from './VideoLibrary.jsx';
import VideoDetail from './VideoDetail.jsx';
import { getCurrentUser, logoutUser } from './authApi.js';
import { addJourneyStop, archiveJourney, completeJourney, getJourney, listJourneys, markStopVisited, rebuildJourney, saveJourney, skipStop, startJourney } from './journeyApi.js';
import { getProfile, updateProfile } from './profileApi.js';
import { getPlace } from './placesApi.js';
import { GUEST_SESSION_ID } from './session.js';
import { getTrip, listTrips } from './tripApi.js';
import 'leaflet/dist/leaflet.css';
import './styles.css';

const Jerusalem3D = lazy(() => import('./features/jerusalem3d/Jerusalem3D.jsx'));

function App() {
  const initialPath = window.location.pathname;
  const initialEventId = initialPath.match(/^\/events\/([a-f\d]{24})$/i)?.[1] || null;
  const [view, setView] = useState(() => window.location.hash === '#states' ? 'states' : initialPath === '/events' || initialEventId ? (initialEventId ? 'event-detail' : 'events') : initialPath === '/admin/events' ? 'admin-events' : initialPath === '/admin/communities' ? 'admin-communities' : 'home');
  const [selectedEventId, setSelectedEventId] = useState(initialEventId);
  const [placeBackView, setPlaceBackView] = useState('explore');
  const [selectedPlaceId, setSelectedPlaceId] = useState(null);
  const [selectedPlacePreview, setSelectedPlacePreview] = useState(null);
  const [selectedVideoId, setSelectedVideoId] = useState(null);
  const [videoBackView, setVideoBackView] = useState('video-library');
  const [feedInitialMode, setFeedInitialMode] = useState('feed');
  const [exploreFilter, setExploreFilter] = useState('All');
  const [builderData, setBuilderData] = useState({});
  const [currentJourney, setCurrentJourney] = useState(null);
  const [currentTrip, setCurrentTrip] = useState(null);
  const [overviewBackView, setOverviewBackView] = useState('recommendation');
  const [selectedGuideRouteId, setSelectedGuideRouteId] = useState(null);
  const [navigationTargetId, setNavigationTargetId] = useState(null);
  const [autoNavigate, setAutoNavigate] = useState(false);
  const [openFeedUpload, setOpenFeedUpload] = useState(false);
  const [builderError, setBuilderError] = useState('');
  const [builderLoading, setBuilderLoading] = useState(false);
  const [journeySummaries, setJourneySummaries] = useState([]);
  const [journeysStatus, setJourneysStatus] = useState('idle');
  const [journeysError, setJourneysError] = useState('');
  const [cancelingJourneyId, setCancelingJourneyId] = useState(null);
  const [journeyActionError, setJourneyActionError] = useState('');
  const [processingStopId, setProcessingStopId] = useState(null);
  const [lastReachedStop, setLastReachedStop] = useState(null);
  const [authStatus, setAuthStatus] = useState('loading');
  const [currentUser, setCurrentUser] = useState(null);
  const [passport, setPassport] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileStatus, setProfileStatus] = useState('idle');
  const [profileError, setProfileError] = useState('');
  const [jerusalemImmersive, setJerusalemImmersive] = useState(false);
  const restoreStarted = useRef(false);

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      const eventId = path.match(/^\/events\/([a-f\d]{24})$/i)?.[1] || null;
      setSelectedEventId(eventId);
      setView(eventId ? 'event-detail' : path === '/events' ? 'events' : path === '/admin/events' ? 'admin-events' : path === '/admin/communities' ? 'admin-communities' : 'home');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const loadProfile = async () => {
    setProfileStatus('loading');
    setProfileError('');
    try {
      const response = await getProfile();
      setProfile(response.data || null);
      setPassport(response.data?.passport || null);
      setProfileStatus('ready');
    } catch {
      setProfile(null);
      setPassport(null);
      setProfileError('\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0634\u062e\u0635\u064a.');
      setProfileStatus('error');
    }
  };

  const journeyIdentity = (user = currentUser) => (user ? { authenticated: true } : { sessionId: GUEST_SESSION_ID });

  const loadJourneySummaries = async (user = currentUser, { throwOnError = false } = {}) => {
    setJourneysStatus('loading');
    setJourneysError('');
    try {
      const journeysResponse = await listJourneys(journeyIdentity(user));
      const summaries = journeysResponse.data || [];
      setJourneySummaries(summaries);
      setJourneysStatus('ready');
      return summaries;
    } catch (error) {
      setJourneysError(error.message || 'Could not load journeys.');
      setJourneysStatus('error');
      if (throwOnError) throw error;
      return [];
    }
  };

  const choosePreferredJourney = async (summaries, user = currentUser) => {
    const visible = summaries.filter(item => item.status !== 'archived');
    const preferred = visible.find(item => item.status === 'active' && item.stopsCount > 0)
      || visible.find(item => item.status === 'planned' && item.stopsCount > 0)
      || visible.find(item => item.status === 'active')
      || visible.find(item => item.status === 'planned')
      || visible[0];
    if (!preferred?.id) {
      setCurrentJourney(null);
      return null;
    }
    const details = await getJourney(preferred.id, journeyIdentity(user));
    setCurrentJourney(details.data);
    return details.data;
  };

  const restoreUserData = async (user) => {
    try {
      const summaries = await loadJourneySummaries(user);
      await choosePreferredJourney(summaries, user);
    } catch {
      // The journey screen can still open and create a new journey if restoration fails.
    }
    try {
      const trips = await listTrips(journeyIdentity(user));
      const latestTripId = trips.data?.[0]?.id;
      if (latestTripId) setCurrentTrip((await getTrip(latestTripId, journeyIdentity(user))).data || null);
      else setCurrentTrip(null);
    } catch {
      setCurrentTrip(null);
    }
    if (user) {
      await loadProfile();
    } else {
      setPassport(null);
      setProfile(null);
      setProfileError('');
      setProfileStatus('idle');
    }
  };

  useEffect(() => {
    if (restoreStarted.current) return;
    restoreStarted.current = true;
    (async () => {
      try {
        const user = (await getCurrentUser()).data;
        setCurrentUser(user);
        await restoreUserData(user);
        setAuthStatus('authenticated');
      } catch (error) {
        setCurrentUser(null);
        await restoreUserData(null);
        setAuthStatus(error.status === 401 ? 'guest' : 'guest-error');
      }
    })();
  }, []);

  const handleAuthenticated = async (user) => {
    setCurrentUser(user);
    await restoreUserData(user);
    setAuthStatus('authenticated');
  };

  const handleLogout = async () => {
    try { await logoutUser(); } finally {
      setCurrentUser(null);
      setPassport(null);
      setCurrentJourney(null);
      setCurrentTrip(null);
      setJourneySummaries([]);
      setProfile(null);
      setProfileStatus('idle');
      setView('profile');
    }
  };

  const openFeedExplore = (filter = 'All') => {
    setExploreFilter(filter);
    setFeedInitialMode('explore');
    setView('feed');
  };

  const goTab = (tab) => {
    if (tab === 'journey') setView('journey');
    else if (tab === 'guide') setView(currentUser?.role === 'tour_guide' ? 'guide-dashboard' : 'journey');
    else if (tab === 'feed') {
      setFeedInitialMode('feed');
      setView('feed');
    }
    else if (tab === 'explore') {
      openFeedExplore();
    }
    else if (tab === 'map') setView('map');
    else if (tab === 'tour3d') setView('tour3d');
    else if (tab === 'profile') {
      setView('profile');
      if (currentUser) void loadProfile();
    }
    else setView(tab);
  };
  const handleProfileUpdate = async (payload) => {
    const response = await updateProfile(payload);
    setCurrentUser(response.data);
    setProfile(current => current ? { ...current, user: response.data } : current);
    return response;
  };
  const openOwnedJourney = async journeyId => {
    try {
      const response = await getJourney(journeyId, journeyIdentity());
      setCurrentJourney(response.data);
      setView('journey');
    } catch {
      // The profile stays visible if an old or archived journey can no longer be opened.
    }
  };
  const goHome = () => {
    window.history.replaceState(null, '', window.location.pathname);
    setView('home');
  };
  const openEvents = (eventId = null) => {
    const path = eventId ? `/events/${encodeURIComponent(eventId)}` : '/events';
    window.history.pushState({}, '', path);
    setSelectedEventId(eventId ? String(eventId) : null);
    setView(eventId ? 'event-detail' : 'events');
  };
  const openAdminEvents = () => {
    if (currentUser?.role !== 'admin') return;
    window.history.pushState({}, '', '/admin/events');
    setView('admin-events');
  };
  const openAdminCommunities = () => {
    if (currentUser?.role !== 'admin') return;
    window.history.pushState({}, '', '/admin/communities');
    setView('admin-communities');
  };
  const openPlaceDetail = (placeOrId, backView = 'explore', preview = null) => {
    const place = placeOrId && typeof placeOrId === 'object' ? placeOrId : preview;
    const identifier = typeof placeOrId === 'string'
      ? placeOrId
      : place?.placeId || place?.id || place?.slug;
    if (!identifier) return;
    setSelectedPlaceId(String(identifier));
    setSelectedPlacePreview(place);
    setPlaceBackView(backView);
    setView('place-detail');
  };
  const openVideoDetail = (videoOrId, backView = 'video-library') => {
    const id = typeof videoOrId === 'string' ? videoOrId : videoOrId?.id;
    if (!id) return;
    setSelectedVideoId(id);
    setVideoBackView(backView);
    setView('video-detail');
  };
  const closePlaceDetail = () => {
    setSelectedPlaceId(null);
    setSelectedPlacePreview(null);
    setView(placeBackView);
  };
  const startBuilder = (preset = {}) => {
    setBuilderData(preset);
    setBuilderError('');
    setView('builder-1');
  };
  const startTripPlanner = () => {
    setCurrentTrip(null);
    setView('trip-planner');
  };
  const journeyCandidates = (summaries = journeySummaries) => {
    const candidates = new Map();
    for (const journey of summaries) {
      if (journey.status === 'active' || journey.status === 'planned') candidates.set(String(journey.id), journey);
    }
    const currentJourneyIsListed = !summaries || summaries.some(journey => String(journey.id) === String(currentJourney?.id));
    if (currentJourneyIsListed && currentJourney?.id && (currentJourney.status === 'active' || currentJourney.status === 'planned')) {
      candidates.set(String(currentJourney.id), {
        id: currentJourney.id,
        title: currentJourney.title || currentJourney.orderedStops?.[0]?.name?.en || 'Current journey',
        status: currentJourney.status,
        stopsCount: currentJourney.orderedStops?.length || 0,
        completedStopsCount: processedStopsCount(currentJourney),
      });
    }
    return [...candidates.values()];
  };
  const resolvePlaceId = async place => {
    const candidate = place?.placeId || place?.id;
    if (/^[a-f\d]{24}$/i.test(String(candidate || ''))) return String(candidate);
    const response = await getPlace(place?.slug || candidate);
    const resolvedId = response.data?.id;
    if (!/^[a-f\d]{24}$/i.test(String(resolvedId || ''))) {
      const error = new Error('This place is not available yet.');
      error.code = 'PLACE_NOT_FOUND';
      throw error;
    }
    return String(resolvedId);
  };
  const addPlaceToJourney = async (place, journeyId = null) => {
    const summaries = await loadJourneySummaries(currentUser, { throwOnError: true });
    const candidates = journeyCandidates(summaries);
    if (currentJourney?.id && !summaries.some(item => String(item.id) === String(currentJourney.id))) setCurrentJourney(null);
    if (!journeyId && candidates.length > 1) return { requiresSelection: true, journeys: candidates };
    if (!journeyId && candidates.length === 0) return { requiresCreate: true };
    const selected = candidates.find(journey => String(journey.id) === String(journeyId || candidates[0].id));
    if (!selected?.id) {
      const error = new Error('This journey cannot be modified.');
      error.code = 'JOURNEY_NOT_MODIFIABLE';
      throw error;
    }
    const placeId = await resolvePlaceId(place);
    try {
      const response = await addJourneyStop(selected.id, placeId, journeyIdentity());
      const result = response?.data?.journey ? response.data : response;
      if (!result?.journey) throw new Error('The journey was not updated. Please try again.');
      setCurrentJourney(result.journey);
      await loadJourneySummaries();
      return result;
    } catch (error) {
      if (error?.code === 'JOURNEY_NOT_FOUND') {
        const refreshed = await loadJourneySummaries(currentUser, { throwOnError: true });
        const refreshedCandidates = journeyCandidates(refreshed);
        if (!refreshedCandidates.length) {
          setCurrentJourney(null);
          return { requiresCreate: true };
        }
        if (refreshedCandidates.length > 1) return { requiresSelection: true, journeys: refreshedCandidates };
      }
      throw error;
    }
  };
  const openCuratedJourney = async (curatedJourney) => {
    const template = curatedJourney?.template || {};
    setJourneysError('');
    try {
      const response = await saveJourney({
        ...template,
        selectedDate: new Date().toISOString().slice(0, 10),
        datasetVersion: 'real-v1',
        budgetMinor: 5000,
        preferredLanguage: 'ar',
        accessibilityRequirements: [],
        pace: 'balanced',
        sessionId: currentUser ? undefined : GUEST_SESSION_ID,
      });
      if (!response.data?.id) throw new Error('Could not save the curated journey.');
      const saved = await getJourney(response.data.id, journeyIdentity());
      if (!saved.data?.orderedStops?.length) {
        setCurrentJourney(saved.data || null);
        setJourneysError('This curated route has no available places right now. Please choose another route.');
        await loadJourneySummaries();
        setView('journey');
        return;
      }
      setCurrentJourney({ ...saved.data, curatedSlug: curatedJourney?.slug || null, title: curatedJourney?.title || null });
      await loadJourneySummaries();
      setOverviewBackView('journey');
      setView('overview');
    } catch (error) {
      setJourneysError(error.message || 'Could not open the selected journey.');
      setView('journey');
    }
  };
  const updateBuilder = (patch) => setBuilderData((current) => ({ ...current, ...patch }));
  const createJourneyFromBuilder = async (patch = {}) => {
    const next = { ...builderData, ...patch };
    updateBuilder(patch);
    setBuilderError('');
    setBuilderLoading(true);
    const today = new Date().toISOString().slice(0, 10);
    try {
      const response = await saveJourney({
        selectedDate: today,
        startLocation: next.startLocation || 'Damascus Gate',
        startCoordinates: next.startCoordinates || undefined,
        destinationCoordinates: next.destinationCoordinates || undefined,
        datasetVersion: 'real-v1',
        availableHours: next.availableHours || 3,
        budgetMinor: 5000,
        preferredLanguage: 'ar',
        interests: next.interests?.length ? next.interests : ['walking', 'culture'],
        accessibilityRequirements: [],
        pace: 'balanced',
        sessionId: currentUser ? undefined : GUEST_SESSION_ID,
      });
      setCurrentJourney(response.data);
      await loadJourneySummaries();
      setOverviewBackView('builder-5');
      setView('overview');
    } catch (error) {
      setBuilderError(error.message || 'Could not create the journey. Check the API and MongoDB.');
    } finally {
      setBuilderLoading(false);
    }
  };
  const rebuildCurrentJourney = async () => {
    if (!currentJourney?.id) return null;
    setJourneysError('');
    try {
      const response = await rebuildJourney(currentJourney.id, journeyIdentity());
      if (!response.data?.orderedStops?.length) throw new Error('Could not rebuild this route. Please adjust the journey preferences.');
      setCurrentJourney(response.data);
      await loadJourneySummaries();
      return response.data;
    } catch (error) {
      setJourneysError(error.message || 'Could not rebuild this route.');
      throw error;
    }
  };

  const selectJourney = async (journeyId, nextView = 'journey') => {
    setJourneysError('');
    try {
      const response = await getJourney(journeyId, journeyIdentity());
      setCurrentJourney(response.data);
      setView(nextView);
      return response.data;
    } catch (error) {
      setJourneysError(error.message || 'Could not load the selected journey.');
      return null;
    }
  };

  const continueJourney = async (journey = currentJourney) => {
    if (!journey?.id || journey.status === 'archived') return;
    setJourneysError('');
    try {
      if (journey.status === 'planned') {
        await startJourney(journey.id, journeyIdentity());
        const response = await getJourney(journey.id, journeyIdentity());
        setCurrentJourney(response.data);
        await loadJourneySummaries();
      }
      setView('active-journey');
    } catch (error) {
      setJourneysError(error.message || 'Could not continue this journey.');
    }
  };

  const cancelJourney = async (journeyId) => {
    if (!journeyId || cancelingJourneyId) return;
    setCancelingJourneyId(journeyId);
    setJourneysError('');
    try {
      await archiveJourney(journeyId, journeyIdentity());
      const summaries = await loadJourneySummaries();
      const visible = summaries.filter(item => item.status !== 'archived');
      if (currentJourney?.id === journeyId) {
        await choosePreferredJourney(visible);
      }
    } catch (error) {
      setJourneysError(error.message || 'Could not cancel this journey.');
    } finally {
      setCancelingJourneyId(null);
    }
  };

  const reloadJourney = async (journeyId = currentJourney?.id) => {
    if (!journeyId) return null;
    const response = await getJourney(journeyId, journeyIdentity());
    setCurrentJourney(response.data);
    return response.data;
  };

  const processedStopsCount = (journey) => {
    const progress = journey?.progress || {};
    return new Set([...(progress.visitedStops || []), ...(progress.skippedStops || [])].map(String)).size;
  };

  const isJourneyProcessed = (journey) => Boolean(journey?.orderedStops?.length && processedStopsCount(journey) >= journey.orderedStops.length);

  const completeCurrentJourney = async (journey) => {
    await completeJourney(journey.id, journeyIdentity());
    const completed = await reloadJourney(journey.id);
    await loadJourneySummaries();
    setCurrentJourney(completed);
    setView('complete');
  };

  const handleArriveAtStop = async (stop) => {
    if (!currentJourney?.id || !stop?.placeId || processingStopId) return null;
    const stopId = String(stop.placeId);
    setProcessingStopId(stopId);
    setJourneyActionError('');
    try {
      await markStopVisited(currentJourney.id, stopId, journeyIdentity());
      const updated = await reloadJourney(currentJourney.id);
      await loadJourneySummaries();
      if (isJourneyProcessed(updated)) {
        await completeCurrentJourney(updated);
      } else {
        setLastReachedStop(stop);
        setNavigationTargetId(null);
        setAutoNavigate(true);
        setView('stop');
      }
      return updated;
    } catch (error) {
      setJourneyActionError(error.message || 'Could not confirm arrival. Try again.');
      return null;
    } finally {
      setProcessingStopId(null);
    }
  };

  const handleSkipStop = async (stop) => {
    if (!currentJourney?.id || !stop?.placeId || processingStopId) return null;
    const stopId = String(stop.placeId);
    setProcessingStopId(stopId);
    setJourneyActionError('');
    try {
      await skipStop(currentJourney.id, stopId, journeyIdentity());
      const updated = await reloadJourney(currentJourney.id);
      await loadJourneySummaries();
      setNavigationTargetId(null);
      setAutoNavigate(true);
      if (isJourneyProcessed(updated)) {
        await completeCurrentJourney(updated);
      } else {
        setView('active-journey');
      }
      return updated;
    } catch (error) {
      setJourneyActionError(error.message || 'Could not skip this stop. Try again.');
      return null;
    } finally {
      setProcessingStopId(null);
    }
  };

  const navActive = (() => {
    if (view === 'feed') return 'feed';
    if (view === 'map') return 'map';
    if (view === 'tour3d') return 'tour3d';
    if (view === 'profile' || view === 'passport') return 'profile';
    if (currentUser?.role === 'tour_guide' && (view === 'guide-dashboard' || view === 'guide-route-editor')) return 'guide';
    if (view.startsWith('builder') || ['trip-planner', 'generating', 'recommendation', 'overview', 'active-journey', 'updated', 'journey', 'stop', 'complete'].includes(view)) return 'journey';
    return 'home';
  })();

  const renderShell = (content) => (
    <main className="app-shell" data-app-shell aria-label="QudsPath">
      <div className="screen-scroll">
        {content}
      </div>
      {/* <BottomNav active={navActive} onChange={goTab} /> */}
      <BottomNav active={navActive} onChange={goTab} currentUser={currentUser} />
    </main>
  );

  if (authStatus === 'loading') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="auth-restore-state" role="status">Restoring your account...</div>
      </main>
    );
  }

  if (view === 'builder-1') {
    return renderShell(
      <JourneyBuilderStep1
        initialData={builderData}
        onBack={() => setView('home')}
        onContinue={(data) => {
          updateBuilder(data);
          setView('builder-2');
        }}
      />
    );
  }

  if (view === 'trip-planner') {
    return renderShell(
      <TripPlanner
        identity={journeyIdentity()}
        initialTrip={currentTrip}
        onBack={() => setView('home')}
        onSaved={(trip) => {
          setCurrentTrip(trip);
          void loadJourneySummaries();
        }}
        onOpenDay={(day) => {
          if (!day?.journey) return;
          setCurrentJourney(day.journey);
          setOverviewBackView('trip-planner');
          setView('overview');
        }}
      />
    );
  }

  if (view === 'tour3d') {
    return (
      <main className={`app-shell${jerusalemImmersive ? ' app-shell--jerusalem-immersive' : ''}`} data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <Suspense fallback={<div className="auth-restore-state" role="status">Preparing 3D Tour...</div>}>
            <Jerusalem3D onImmersiveChange={setJerusalemImmersive} />
          </Suspense>
        </div>
        {!jerusalemImmersive && <BottomNav active={navActive} onChange={goTab} currentUser={currentUser} />}
      </main>
    );
  }

  if (view === 'builder-2') {
    return renderShell(
      <JourneyBuilderStep2
        initialSelected={builderData.selectedInterestIds}
        onBack={() => setView('builder-1')}
        onContinue={(data) => {
          updateBuilder(data);
          setView('builder-4');
        }}
      />
    );
  }


  if (view === 'builder-4') {
    return renderShell(<JourneyBuilderStep4 onBack={() => setView('builder-2')} onContinue={() => setView('builder-5')} />);
  }

  if (view === 'builder-5') {
    return renderShell(<JourneyBuilderStep5 onBack={() => setView('builder-4')} onContinue={() => createJourneyFromBuilder()} error={builderError} loading={builderLoading} />);
  }

  if (view === 'generating') {
    return renderShell(<JourneyGenerating onComplete={() => setView('recommendation')} />);
  }

  if (view === 'recommendation') {
    return renderShell(<JourneyRecommendation onBack={() => setView('builder-5')} onChoose={() => setView('overview')} />);
  }

  if (view === 'overview') {
    return renderShell(
      <JourneyOverview
        journey={currentJourney}
        onBack={() => setView(overviewBackView)}
        onAdjust={() => setView('builder-1')}
        onRebuild={rebuildCurrentJourney}
        onStart={() => {
          setNavigationTargetId(null);
          setAutoNavigate(false);
          void continueJourney(currentJourney);
        }}
        onNavigateToPlace={(place) => {
          setNavigationTargetId(place.placeId);
          setAutoNavigate(true);
          setView('active-journey');
        }}
      />
    );
  }

  if (view === 'active-journey') {
    return renderShell(
      <ActiveJourney
        journey={currentJourney}
        targetPlaceId={navigationTargetId}
        autoNavigate={autoNavigate}
        actionError={journeyActionError}
        processingStopId={processingStopId}
        onBack={() => setView('journey')}
        onAdjust={() => setView('updated')}
        onArrive={handleArriveAtStop}
        onSkip={handleSkipStop}
        onSharePhoto={() => {
          setFeedInitialMode('feed');
          setOpenFeedUpload(true);
          setView('feed');
        }}
      />
    );
  }

  if (view === 'updated') {
    return renderShell(<JourneyUpdated onBack={() => setView('active-journey')} onContinue={() => setView('active-journey')} />);
  }

  if (view === 'journey') {
    return renderShell(
          <JourneyScreen
            journey={currentJourney}
            journeys={journeySummaries}
            loading={journeysStatus === 'loading'}
            error={journeysError}
            cancelingJourneyId={cancelingJourneyId}
            onSelectJourney={selectJourney}
            onContinue={continueJourney}
            onCancelJourney={cancelJourney}
            onPlanNew={() => startBuilder()}
            onPlanStay={startTripPlanner}
            trip={currentTrip}
            onOpenTrip={() => setView('trip-planner')}
            onRetry={() => void loadJourneySummaries()}
            onNavigateToPlace={(place) => {
          setNavigationTargetId(place.placeId);
          setAutoNavigate(true);
          setView('active-journey');
        }}
      />
    );
  }

  if (view === 'guide-dashboard' || view === 'guide-route-editor') {
    if (currentUser?.role !== 'tour_guide') {
      return renderShell(
        <JourneyScreen
          journey={currentJourney}
          journeys={journeySummaries}
          loading={journeysStatus === 'loading'}
          error={journeysError}
          cancelingJourneyId={cancelingJourneyId}
          onSelectJourney={selectJourney}
          onContinue={continueJourney}
          onCancelJourney={cancelJourney}
          onPlanNew={() => startBuilder()}
          onPlanStay={startTripPlanner}
          trip={currentTrip}
          onOpenTrip={() => setView('trip-planner')}
          onRetry={() => void loadJourneySummaries()}
          onNavigateToPlace={(place) => {
            setNavigationTargetId(place.placeId);
            setAutoNavigate(true);
            setView('active-journey');
          }}
        />
      );
    }
    if (view === 'guide-route-editor') {
      return renderShell(
        <GuideRouteEditor
          routeId={selectedGuideRouteId}
          currentUser={currentUser}
          onBack={() => setView('guide-dashboard')}
        />
      );
    }
    return renderShell(
      <GuideDashboard
        currentUser={currentUser}
        onCreateRoute={() => {
          setSelectedGuideRouteId(null);
          setView('guide-route-editor');
        }}
        onEditRoute={(route) => {
          setSelectedGuideRouteId(route?.id || null);
          setView('guide-route-editor');
        }}
      />
    );
  }

  if (view === 'stop') {
    return renderShell(
      <StopExperience
        stop={lastReachedStop}
        journey={currentJourney}
        onBack={() => setView('active-journey')}
        onComplete={() => {
          setLastReachedStop(null);
          setView('active-journey');
        }}
        onSkip={() => setView('active-journey')}
      />
    );
  }

  if (view === 'complete') {
    return renderShell(
      <JourneyComplete onViewPassport={() => {
        setView('profile');
        if (currentUser) void loadProfile();
      }} onExploreMore={() => startBuilder()} />
    );
  }

  if (view === 'passport') {
    return renderShell(<PassportScreen onBack={() => setView('complete')} passport={passport} user={currentUser} />);
  }

  if (view === 'profile') {
    return renderShell(
      <ProfileScreen
        currentUser={currentUser}
        profile={profile}
        loading={Boolean(currentUser && profileStatus === 'loading')}
        error={profileError}
        onRetry={loadProfile}
        onAuthenticated={handleAuthenticated}
        onLogout={handleLogout}
        onUpdateProfile={handleProfileUpdate}
        onOpenJourney={openOwnedJourney}
        onOpenAdminEvents={openAdminEvents}
        onOpenAdminCommunities={openAdminCommunities}
      />
    );
  }

  if (view === 'events' || view === 'event-detail') {
    return renderShell(<EventsScreen eventId={selectedEventId} currentUser={currentUser} onOpenEvent={openEvents} onBack={() => openEvents()} onRequireAuth={() => setView('profile')} />);
  }

  if (view === 'video-library') {
    return renderShell(<VideoLibrary onBack={goHome} onOpenVideo={(video) => openVideoDetail(video, 'video-library')} />);
  }

  if (view === 'video-detail') {
    return renderShell(<VideoDetail videoId={selectedVideoId} onBack={() => setView(videoBackView)} onOpenPlace={(slug) => openPlaceDetail(slug, 'video-detail')} />);
  }

  if (view === 'admin-events') {
    if (currentUser?.role !== 'admin') return renderShell(<ProfileScreen currentUser={currentUser} profile={profile} onAuthenticated={handleAuthenticated} onLogout={handleLogout} onOpenAdminEvents={openAdminEvents} onOpenAdminCommunities={openAdminCommunities} />);
    return renderShell(<AdminEventsScreen onBack={() => { window.history.pushState({}, '', '/profile'); setView('profile'); }} />);
  }

  if (view === 'admin-communities') {
    if (currentUser?.role !== 'admin') return renderShell(<ProfileScreen currentUser={currentUser} profile={profile} onAuthenticated={handleAuthenticated} onLogout={handleLogout} onOpenAdminEvents={openAdminEvents} onOpenAdminCommunities={openAdminCommunities} />);
    return renderShell(<AdminCommunitiesScreen onBack={() => { window.history.pushState({}, '', '/profile'); setView('profile'); }} />);
  }

  if (view === 'feed') {
    return renderShell(
      <FeedScreen
        currentUser={currentUser}
        currentJourney={currentJourney}
        journeySummaries={journeySummaries}
        initialMode={feedInitialMode}
        exploreFilter={exploreFilter}
        openUpload={openFeedUpload}
        onUploadOpenHandled={() => setOpenFeedUpload(false)}
        onRequireAuth={() => setView('profile')}
        onViewPlace={(place) => {
          setFeedInitialMode('explore');
          openPlaceDetail(place, 'feed');
        }}
        onAddPlace={addPlaceToJourney}
        onCreateJourney={() => startBuilder()}
        onViewJourney={() => setView('journey')}
      />
    );
  }

  if (view === 'explore') {
    return renderShell(
      <ExploreScreen
        currentJourney={currentJourney}
        onViewPlace={(place) => openPlaceDetail(place, 'explore')}
        onAddPlace={addPlaceToJourney}
        onCreateJourney={() => startBuilder()}
        onViewJourney={() => setView('journey')}
        initialFilter={exploreFilter}
      />
    );
  }

  if (view === 'map') {
    return renderShell(
      <MapScreen
        currentJourney={currentJourney}
        onViewPlace={(place) => openPlaceDetail(place, 'map')}
        onAddPlace={addPlaceToJourney}
        onCreateJourney={() => startBuilder()}
        onViewJourney={() => setView('journey')}
        onNavigatePlace={(place) => {
          const target = currentJourney?.orderedStops?.find(stop => (
            String(stop.placeId) === String(place?.id) || stop.slug === place?.slug
          ));
          if (!target) {
            setView('journey');
            return;
          }
          setNavigationTargetId(target.placeId);
          setAutoNavigate(true);
          setView('active-journey');
        }}
      />
    );
  }

  if (view === 'place-detail') {
    return renderShell(
      <PlaceDetail
        key={selectedPlaceId || 'missing-place'}
        placeId={selectedPlaceId}
        initialPlace={selectedPlacePreview}
        preferredLanguage={currentUser?.preferredLanguage}
        onBack={closePlaceDetail}
        onAddToJourney={addPlaceToJourney}
        onOpenVideo={(video) => openVideoDetail(video, 'place-detail')}
        onNavigate={(place) => {
          const target = currentJourney?.orderedStops?.find(stop => (
            String(stop.placeId) === String(place?.id) || stop.slug === place?.slug
          ));
          if (!target) {
            setView('journey');
            return;
          }
          setNavigationTargetId(target.placeId);
          setAutoNavigate(true);
          setView('active-journey');
        }}
      />
    );
  }

  if (view === 'states') {
    return renderShell(<QudsStates onBack={goHome} />);
  }

  return renderShell(
    <HomeScreen
      currentJourney={currentJourney}
      onNavigate={goTab}
      onStartBuilder={() => startBuilder()}
      onStartStay={startTripPlanner}
      onViewPlace={(placeId, preview) => openPlaceDetail(placeId, 'home', preview)}
      onExploreTheme={(filter) => openFeedExplore(filter)}
      onOpenJourneyTemplate={openCuratedJourney}
      onOpenEvents={() => openEvents()}
      onOpenEvent={openEvents}
    />
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
