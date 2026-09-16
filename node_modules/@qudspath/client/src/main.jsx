import React, { useEffect, useRef, useState } from 'react';
import AccountAccessScreen from './AccountAccessScreen.jsx';
import { createRoot } from 'react-dom/client';
import BottomNav from './BottomNav.jsx';
import HomeScreen from './HomeScreen.jsx';
import JourneyBuilderStep1 from './JourneyBuilderStep1.jsx';
import JourneyBuilderStep2 from './JourneyBuilderStep2.jsx';
import JourneyBuilderStep3 from './JourneyBuilderStep3.jsx';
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
import QudsStates from './QudsStates.jsx';
import FeedScreen from './FeedScreen.jsx';
import { getCurrentUser, logoutUser } from './authApi.js';
import { getJourney, listJourneys, saveJourney } from './journeyApi.js';
import { getProfile, updateProfile } from './profileApi.js';
import { GUEST_SESSION_ID } from './session.js';
import 'leaflet/dist/leaflet.css';
import './styles.css';

function App() {
  const [view, setView] = useState(() => window.location.hash === '#states' ? 'states' : 'home');
  const [builderData, setBuilderData] = useState({});
  const [currentJourney, setCurrentJourney] = useState(null);
  const [navigationTargetId, setNavigationTargetId] = useState(null);
  const [autoNavigate, setAutoNavigate] = useState(false);
  const [openFeedUpload, setOpenFeedUpload] = useState(false);
  const [builderError, setBuilderError] = useState('');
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

  const restoreUserData = async (user) => {
    const identity = user ? { userId: user.id } : { sessionId: GUEST_SESSION_ID };
    try {
      const journeysResponse = await listJourneys(identity);
      const summaries = journeysResponse.data || [];
      const preferred = summaries.find(item => item.status === 'active') || summaries.find(item => item.status === 'planned') || summaries[0];
      if (preferred?.id) {
        const details = await getJourney(preferred.id, identity);
        setCurrentJourney(details.data);
      } else {
        setCurrentJourney(null);
      }
    } catch {
      // The journey screen can still open and create a new journey if restoration fails.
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
      setProfile(null);
      setProfileStatus('idle');
      setView('profile');
    }
  };

  const goTab = (tab) => {
    if (tab === 'journey') setView('journey');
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
      const response = await getJourney(journeyId, { userId: currentUser?.id });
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
  const updateBuilder = (patch) => setBuilderData((current) => ({ ...current, ...patch }));
  const createJourneyFromBuilder = async (patch = {}) => {
    const next = { ...builderData, ...patch };
    updateBuilder(patch);
    setBuilderError('');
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
        userId: currentUser?.id || undefined,
        sessionId: currentUser ? undefined : GUEST_SESSION_ID,
      });
      setCurrentJourney(response.data);
      setView('overview');
    } catch (error) {
      setBuilderError(error.message || 'Could not create the journey. Check the API and MongoDB.');
    }
  };

  if (authStatus === 'loading') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="auth-restore-state" role="status">Restoring your account...</div>
      </main>
    );
  }

  if (view === 'builder-1') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyBuilderStep1
            onBack={() => setView('home')}
            onContinue={(data) => {
              updateBuilder(data);
              setView('builder-2');
            }}
          />
        </div>
      </main>
    );
  }

  if (view === 'builder-2') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyBuilderStep2
            onBack={() => setView('builder-1')}
            onContinue={(data) => {
              updateBuilder(data);
              setView('builder-3');
            }}
          />
        </div>
      </main>
    );
  }

  if (view === 'builder-3') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyBuilderStep3 onBack={() => setView('builder-2')} onContinue={() => setView('builder-4')} />
        </div>
      </main>
    );
  }

  if (view === 'builder-4') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyBuilderStep4 onBack={() => setView('builder-3')} onContinue={() => setView('builder-5')} />
        </div>
      </main>
    );
  }

  if (view === 'builder-5') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyBuilderStep5 onBack={() => setView('builder-4')} onContinue={() => createJourneyFromBuilder()} error={builderError} />
        </div>
      </main>
    );
  }

  if (view === 'generating') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyGenerating onComplete={() => setView('recommendation')} />
        </div>
      </main>
    );
  }

  if (view === 'recommendation') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyRecommendation onBack={() => setView('builder-5')} onChoose={() => setView('overview')} />
        </div>
      </main>
    );
  }

  if (view === 'overview') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyOverview
            journey={currentJourney}
            onBack={() => setView('recommendation')}
            onAdjust={() => setView('builder-1')}
            onStart={() => {
              setNavigationTargetId(null);
              setAutoNavigate(false);
              setView('active-journey');
            }}
            onNavigateToPlace={(place) => {
              setNavigationTargetId(place.placeId);
              setAutoNavigate(true);
              setView('active-journey');
            }}
          />
        </div>
      </main>
    );
  }

  if (view === 'active-journey') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <ActiveJourney
            journey={currentJourney}
            targetPlaceId={navigationTargetId}
            autoNavigate={autoNavigate}
            onBack={() => setView('overview')}
            onAdjust={() => setView('updated')}
            onArrive={() => setView('stop')}
            onSharePhoto={() => {
              setOpenFeedUpload(true);
              setView('feed');
            }}
          />
        </div>
      </main>
    );
  }

  if (view === 'updated') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyUpdated onBack={() => setView('active-journey')} onContinue={() => setView('active-journey')} />
        </div>
      </main>
    );
  }

  if (view === 'journey') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyScreen
            journey={currentJourney}
            onContinue={() => setView('active-journey')}
            onPlanNew={() => setView('builder-1')}
            onNavigateToPlace={(place) => {
              setNavigationTargetId(place.placeId);
              setAutoNavigate(true);
              setView('active-journey');
            }}
          />
        </div>
        <BottomNav active="journey" onChange={goTab} />
      </main>
    );
  }

  if (view === 'stop') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <StopExperience
            onBack={() => setView('active-journey')}
            onComplete={() => setView('complete')}
            onSkip={() => setView('active-journey')}
          />
        </div>
      </main>
    );
  }

  if (view === 'complete') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyComplete onViewPassport={() => {
            setView('profile');
            if (currentUser) void loadProfile();
          }} onExploreMore={() => setView('builder-1')} />
        </div>
      </main>
    );
  }

  if (view === 'passport') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <PassportScreen onBack={() => setView('complete')} passport={passport} user={currentUser} />
        </div>
      </main>
    );
  }

  if (view === 'profile') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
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
          />
        </div>
        <BottomNav active="profile" onChange={goTab} />
      </main>
    );
  }

  if (view === 'feed') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <FeedScreen
            currentUser={currentUser}
            currentJourney={currentJourney}
            openUpload={openFeedUpload}
            onUploadOpenHandled={() => setOpenFeedUpload(false)}
            onRequireAuth={() => setView('profile')}
          />
        </div>
        <BottomNav active="feed" onChange={goTab} />
      </main>
    );
  }

  if (view === 'explore') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <ExploreScreen onViewPlace={() => setView('place-detail')} />
        </div>
        <BottomNav active="explore" onChange={goTab} />
      </main>
    );
  }

  if (view === 'place-detail') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <PlaceDetail onBack={() => setView('explore')} />
        </div>
      </main>
    );
  }

  if (view === 'states') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <QudsStates onBack={goHome} />
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell" data-app-shell aria-label="QudsPath">
      <div className="screen-scroll">
        <HomeScreen onNavigate={goTab} onStartBuilder={() => setView('builder-1')} />
      </div>
      <BottomNav active="home" onChange={goTab} />
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
