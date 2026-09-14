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
import './styles.css';

function App() {
  const [view, setView] = useState('home');
  const comingNext = () => window.alert('This screen will be added in the next merge step.');

  if (view === 'builder-1') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyBuilderStep1 onBack={() => setView('home')} onContinue={() => setView('builder-2')} />
        </div>
      </main>
    );
  }

  if (view === 'builder-2') {
    return (
      <main className="app-shell" data-app-shell aria-label="QudsPath">
        <div className="screen-scroll">
          <JourneyBuilderStep2 onBack={() => setView('builder-1')} onContinue={() => setView('builder-3')} />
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
          <JourneyBuilderStep5 onBack={() => setView('builder-4')} onContinue={() => setView('generating')} />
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
          <ActiveJourney onBack={() => setView('overview')} onAdjust={() => setView('builder-1')} />
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell" data-app-shell aria-label="QudsPath">
      <div className="screen-scroll">
        <HomeScreen onNavigate={comingNext} onStartBuilder={() => setView('builder-1')} />
      </div>
      <BottomNav active="home" onChange={comingNext} />
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
