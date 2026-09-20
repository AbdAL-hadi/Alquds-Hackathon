import React, { useEffect, useRef, useState } from 'react';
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
import GuideDashboard from './GuideDashboard.jsx';
import GuideRouteEditor from './GuideRouteEditor.jsx';
import { GuideSessionCreate, GuideSessionDetails, GuideSessionJoin, GuideSessionLive, GuideSessionParticipant, MyGuidedSessions, PublicGuideSessionDetail, PublicGuidedSessions } from './GuideSessionScreen.jsx';
import QudsStates from './QudsStates.jsx';
import FeedScreen from './FeedScreen.jsx';
import MapScreen from './MapScreen.jsx';
import { getCurrentUser, logoutUser } from './authApi.js';
import { addJourneyStop, archiveJourney, completeJourney, getJourney, listJourneys, markStopVisited, rebuildJourney, saveJourney, skipStop, startJourney } from './journeyApi.js';
import { getProfile, updateProfile } from './profileApi.js';
import { getMyGuidedSessions, getPublicGuideSessions } from './guideSessionsApi.js';
import { clearStoredGuideSessionJoinCode, getStoredGuideSessionJoinCode, parseGuideSessionJoinIntent, storeGuideSessionJoinCode } from './guideSessionShareLinks.js';
import { getPlace } from './placesApi.js';
import { GUEST_SESSION_ID } from './session.js';
import 'leaflet/dist/leaflet.css';
import './styles.css';

function App() {
  const [view, setView] = useState(() => window.location.hash === '#states' ? 'states' : 'home');
  const [pendingJoinCode, setPendingJoinCode] = useState(() => parseGuideSessionJoinIntent(window.location)?.joinCode || getStoredGuideSessionJoinCode() || '');
  const [placeBackView, setPlaceBackView] = useState('explore');
  const [selectedPlaceId, setSelectedPlaceId] = useState(null);
  const [selectedPlacePreview, setSelectedPlacePreview] = useState(null);
  const [feedInitialMode, setFeedInitialMode] = useState('feed');
  const [exploreFilter, setExploreFilter] = useState('All');
  const [builderData, setBuilderData] = useState({});
  const [currentJourney, setCurrentJourney] = useState(null);
  const [selectedGuideRouteId, setSelectedGuideRouteId] = useState(null);
  const [selectedGuideRoute, setSelectedGuideRoute] = useState(null);
  const [selectedGuideSession, setSelectedGuideSession] = useState(null);
  const [selectedParticipantSession, setSelectedParticipantSession] = useState(null);
  const [selectedPublicGuideSession, setSelectedPublicGuideSession] = useState(null);
  const [guidedSessions, setGuidedSessions] = useState([]);
  const [guidedSessionsStatus, setGuidedSessionsStatus] = useState('idle');
  const [guidedSessionsError, setGuidedSessionsError] = useState('');
  const [publicGuidedSessions, setPublicGuidedSessions] = useState([]);
  const [publicGuidedSessionsStatus, setPublicGuidedSessionsStatus] = useState('idle');
  const [publicGuidedSessionsError, setPublicGuidedSessionsError] = useState('');
  const [guideDashboardSection, setGuideDashboardSection] = useState('routes');
  const [navigationTargetId, setNavigationTargetId] = useState(null);
  const [autoNavigate, setAutoNavigate] = useState(false);
  const [pendingAuthView, setPendingAuthView] = useState(null);
  const [authPrompt, setAuthPrompt] = useState('');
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
  const restoreStarted = useRef(false);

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

  const loadGuidedSessions = async () => {
    setGuidedSessionsStatus('loading');
    setGuidedSessionsError('');
    try {
      const response = await getMyGuidedSessions();
      const sessions = response.data || [];
      setGuidedSessions(sessions);
      setGuidedSessionsStatus('ready');
      return sessions;
    } catch (error) {
      setGuidedSessionsError(error.message || 'Could not load guided journeys.');
      setGuidedSessionsStatus('error');
      return [];
    }
  };

  const loadPublicGuidedSessions = async (filters = {}) => {
    setPublicGuidedSessionsStatus('loading');
    setPublicGuidedSessionsError('');
    try {
      const response = await getPublicGuideSessions(filters);
      const sessions = response.data || [];
      setPublicGuidedSessions(sessions);
      setPublicGuidedSessionsStatus('ready');
      return sessions;
    } catch (error) {
      setPublicGuidedSessionsError(error.message || 'Could not load public guided journeys.');
      setPublicGuidedSessionsStatus('error');
      return [];
    }
  };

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
    await loadPublicGuidedSessions();
    if (user) {
      await loadProfile();
      await loadGuidedSessions();
    } else {
      setPassport(null);
      setProfile(null);
      setGuidedSessions([]);
      setGuidedSessionsError('');
      setGuidedSessionsStatus('idle');
      setProfileError('');
      setProfileStatus('idle');
    }
  };

  useEffect(() => {
    if (restoreStarted.current) return;
    restoreStarted.current = true;
    (async () => {
      const joinIntent = parseGuideSessionJoinIntent(window.location);
      const joinCode = joinIntent?.joinCode || getStoredGuideSessionJoinCode() || pendingJoinCode;
      if (joinCode) {
        storeGuideSessionJoinCode(joinCode);
        setPendingJoinCode(joinCode);
      }
      try {
        const user = (await getCurrentUser()).data;
        setCurrentUser(user);
        await restoreUserData(user);
        setAuthStatus('authenticated');
        if (joinCode) {
          setPendingJoinCode(joinCode);
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
          setView('guide-session-join');
        }
      } catch (error) {
        setCurrentUser(null);
        await restoreUserData(null);
        setAuthStatus(error.status === 401 ? 'guest' : 'guest-error');
        if (joinCode) {
          setPendingJoinCode(joinCode);
          window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
          setAuthPrompt('Sign in to join this guided journey.');
          setPendingAuthView('guide-session-join');
          setView('profile');
        }
      }
    })();
  }, []);

  const handleAuthenticated = async (user) => {
    setCurrentUser(user);
    await restoreUserData(user);
    setAuthStatus('authenticated');
    if (pendingAuthView) {
      setView(pendingAuthView);
      setPendingAuthView(null);
      setAuthPrompt('');
    }
  };

  const clearPendingJoinIntent = () => {
    clearStoredGuideSessionJoinCode();
    setPendingJoinCode('');
  };

  const handleLogout = async () => {
    try { await logoutUser(); } finally {
      setCurrentUser(null);
      setPassport(null);
      setCurrentJourney(null);
      setJourneySummaries([]);
      setGuidedSessions([]);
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
    if (pendingJoinCode && tab !== 'profile') {
      clearPendingJoinIntent();
      setPendingAuthView(current => current === 'guide-session-join' ? null : current);
      setAuthPrompt('');
    }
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
    clearPendingJoinIntent();
    window.history.replaceState(null, '', window.location.pathname);
    setView('home');
  };
  const openGuideSessionJoin = () => {
    clearPendingJoinIntent();
    if (!currentUser) {
      setAuthPrompt('Sign in to join a guided journey.');
      setPendingAuthView('guide-session-join');
      setView('profile');
      return;
    }
    setView('guide-session-join');
  };
  const openParticipantSession = (session) => {
    if (!session?.id) return;
    setSelectedParticipantSession(session);
    setView('participant-guide-session');
  };
  const openMyGuidedSessions = () => {
    if (!currentUser) {
      setAuthPrompt('Sign in to view your guided journeys.');
      setPendingAuthView('guided-sessions');
      setView('profile');
      return;
    }
    void loadGuidedSessions();
    setView('guided-sessions');
  };
  const openPublicGuidedSessions = () => {
    void loadPublicGuidedSessions();
    setView('public-guided-sessions');
  };
  const openPublicGuideSession = (session) => {
    if (!session?.id) return;
    setSelectedPublicGuideSession(session);
    setView('public-guide-session-detail');
  };
  const requireAuthForPublicGuideSession = (session) => {
    setSelectedPublicGuideSession(session || selectedPublicGuideSession);
    setAuthPrompt('Sign in to join this guided journey.');
    setPendingAuthView('public-guide-session-detail');
    setView('profile');
  };
  const handlePublicGuideSessionJoined = (session) => {
    setGuidedSessions(current => [session, ...current.filter(item => item.id !== session.id)]);
    openParticipantSession(session);
    void loadGuidedSessions();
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
    if (view === 'profile' || view === 'passport') return 'profile';
    if (currentUser?.role === 'tour_guide' && (view === 'guide-dashboard' || view === 'guide-route-editor' || view === 'guide-session-create' || view === 'guide-session-live' || view === 'guide-session-details')) return 'guide';
    if (view.startsWith('builder') || ['generating', 'recommendation', 'overview', 'active-journey', 'updated', 'journey', 'stop', 'complete'].includes(view)) return 'journey';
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
        onBack={() => setView('recommendation')}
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
            onRetry={() => void loadJourneySummaries()}
            onNavigateToPlace={(place) => {
          setNavigationTargetId(place.placeId);
          setAutoNavigate(true);
          setView('active-journey');
        }}
      />
    );
  }

  if (view === 'guide-dashboard' || view === 'guide-route-editor' || view === 'guide-session-create' || view === 'guide-session-live' || view === 'guide-session-details') {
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
    if (view === 'guide-session-create') {
      return renderShell(
        <GuideSessionCreate
          route={selectedGuideRoute}
          onBack={() => {
            setGuideDashboardSection('routes');
            setView('guide-dashboard');
          }}
          onOpenSessions={() => {
            setGuideDashboardSection('sessions');
            setView('guide-dashboard');
          }}
          onOpenLiveSession={(session) => {
            setSelectedGuideSession(session);
            setView('guide-session-live');
          }}
        />
      );
    }
    if (view === 'guide-session-live') {
      return renderShell(
        <GuideSessionLive
          sessionId={selectedGuideSession?.id}
          initialSession={selectedGuideSession}
          onBack={() => {
            setGuideDashboardSection('sessions');
            setView('guide-dashboard');
          }}
          onOpenSessionDetails={(session) => {
            setSelectedGuideSession(session);
            setView('guide-session-details');
          }}
        />
      );
    }
    if (view === 'guide-session-details') {
      return renderShell(
        <GuideSessionDetails
          sessionId={selectedGuideSession?.id}
          initialSession={selectedGuideSession}
          onBack={() => {
            setGuideDashboardSection('sessions');
            setView('guide-dashboard');
          }}
        />
      );
    }
    return renderShell(
      <GuideDashboard
        currentUser={currentUser}
        initialSection={guideDashboardSection}
        onCreateRoute={() => {
          setSelectedGuideRouteId(null);
          setSelectedGuideRoute(null);
          setGuideDashboardSection('routes');
          setView('guide-route-editor');
        }}
        onEditRoute={(route) => {
          setSelectedGuideRouteId(route?.id || null);
          setSelectedGuideRoute(route || null);
          setView('guide-route-editor');
        }}
        onCreateSession={(route) => {
          setSelectedGuideRoute(route || null);
          setView('guide-session-create');
        }}
        onOpenLiveSession={(session) => {
          setSelectedGuideSession(session || null);
          setView('guide-session-live');
        }}
        onOpenSessionDetails={(session) => {
          setSelectedGuideSession(session || null);
          setView('guide-session-details');
        }}
      />
    );
  }

  if (view === 'guide-session-join') {
    return renderShell(<GuideSessionJoin initialJoinCode={pendingJoinCode} onBack={goHome} onDone={goHome} onOpenJourney={(session) => {
      clearPendingJoinIntent();
      setGuidedSessions(current => [session, ...current.filter(item => item.id !== session.id)]);
      openParticipantSession(session);
      void loadGuidedSessions();
    }} onJoinIntentResolved={clearPendingJoinIntent} />);
  }

  if (view === 'participant-guide-session') {
    return renderShell(<GuideSessionParticipant sessionId={selectedParticipantSession?.id} initialSession={selectedParticipantSession} onBack={goHome} />);
  }

  if (view === 'guided-sessions') {
    return renderShell(
      <MyGuidedSessions
        sessions={guidedSessions}
        loading={guidedSessionsStatus === 'loading'}
        error={guidedSessionsError}
        onBack={goHome}
        onOpenSession={openParticipantSession}
        onRetry={loadGuidedSessions}
      />
    );
  }

  if (view === 'public-guided-sessions') {
    return renderShell(
      <PublicGuidedSessions
        sessions={publicGuidedSessions}
        loading={publicGuidedSessionsStatus === 'loading'}
        error={publicGuidedSessionsError}
        onBack={goHome}
        onOpenSession={openPublicGuideSession}
        onRetry={loadPublicGuidedSessions}
      />
    );
  }

  if (view === 'public-guide-session-detail') {
    return renderShell(
      <PublicGuideSessionDetail
        sessionId={selectedPublicGuideSession?.id}
        initialSession={selectedPublicGuideSession}
        currentUser={currentUser}
        onBack={openPublicGuidedSessions}
        onRequireAuth={requireAuthForPublicGuideSession}
        onJoined={handlePublicGuideSessionJoined}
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
        authPrompt={authPrompt}
        initialAuthMode={pendingAuthView ? 'login' : null}
      />
    );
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
        onBack={closePlaceDetail}
        onAddToJourney={addPlaceToJourney}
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
      onViewPlace={(placeId, preview) => openPlaceDetail(placeId, 'home', preview)}
      onExploreTheme={(filter) => openFeedExplore(filter)}
      onOpenJourneyTemplate={openCuratedJourney}
      onJoinGuideSession={openGuideSessionJoin}
      guidedSession={preferredGuidedSession(guidedSessions)}
      guidedSessionCount={activeGuidedSessions(guidedSessions).length}
      onOpenGuidedSession={openParticipantSession}
      onOpenGuidedSessions={openMyGuidedSessions}
      publicGuidedSessions={homePublicGuidedSessions(publicGuidedSessions)}
      onOpenPublicGuidedSession={openPublicGuideSession}
      onOpenPublicGuidedSessions={openPublicGuidedSessions}
    />
  );
}

function activeGuidedSessions(sessions = []) {
  return sessions.filter(session => session.status === 'live' || session.status === 'scheduled');
}

function preferredGuidedSession(sessions = []) {
  const active = activeGuidedSessions(sessions);
  const live = active.find(session => session.status === 'live');
  if (live) return live;
  const scheduled = active.filter(session => session.status === 'scheduled');
  return scheduled.sort((a, b) => {
    const aTime = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.POSITIVE_INFINITY;
    const bTime = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.POSITIVE_INFINITY;
    if (aTime !== bTime) return aTime - bTime;
    return String(a.id).localeCompare(String(b.id));
  })[0] || null;
}

function homePublicGuidedSessions(sessions = []) {
  return [...sessions]
    .filter(session => session.status === 'live' || session.status === 'scheduled')
    .sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (b.status === 'live' && a.status !== 'live') return 1;
      const aTime = a.scheduledAt ? new Date(a.scheduledAt).getTime() : Number.POSITIVE_INFINITY;
      const bTime = b.scheduledAt ? new Date(b.scheduledAt).getTime() : Number.POSITIVE_INFINITY;
      if (aTime !== bTime) return aTime - bTime;
      return String(a.id).localeCompare(String(b.id));
    })
    .slice(0, 3);
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
