import React, { useState } from 'react';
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
import ExploreScreen from './ExploreScreen.jsx';
import PlaceDetail from './PlaceDetail.jsx';
import JourneyUpdated from './JourneyUpdated.jsx';
import JourneyScreen from './JourneyScreen.jsx';
import QudsStates from './QudsStates.jsx';
import { saveJourney } from './journeyApi.js';
import 'leaflet/dist/leaflet.css';
import './styles.css';

function App() {
  const [view, setView] = useState(() => window.location.hash === '#states' ? 'states' : 'home');
  const [builderData, setBuilderData] = useState({});
  const [currentJourney, setCurrentJourney] = useState(null);
  const [builderError, setBuilderError] = useState('');
  const goTab = (tab) => {
    if (tab === 'journey') setView('journey');
    else if (tab === 'passport') setView('passport-tab');
    else setView(tab);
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
        availableHours: next.availableHours || 3,
        budgetMinor: 5000,
        preferredLanguage: 'ar',
        interests: next.interests?.length ? next.interests : ['walking', 'culture'],
        accessibilityRequirements: [],
        pace: 'balanced',
        sessionId: 'local-demo-session',
      });
      setCurrentJourney(response.data);
      setView('overview');
    } catch (error) {
      setBuilderError(error.message || 'Could not create the journey. Check the API and MongoDB.');
    }
  };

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
            onStart={() => setView('active-journey')}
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
            onBack={() => setView('overview')}
            onAdjust={() => setView('updated')}
            onArrive={() => setView('stop')}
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
          <JourneyScreen journey={currentJourney} onContinue={() => setView('active-journey')} onPlanNew={() => setView('builder-1')} />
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
          <JourneyComplete onViewPassport={() => setView('passport-tab')} onExploreMore={() => setView('builder-1')} />
        </div>
      </main>
    );
  }

  if (view === 'passport') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <PassportScreen onBack={() => setView('complete')} />
        </div>
      </main>
    );
  }

  if (view === 'passport-tab') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <PassportScreen />
        </div>
        <BottomNav active="passport" onChange={goTab} />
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
