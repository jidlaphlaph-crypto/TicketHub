import React, { useCallback, useEffect, useState } from 'react';
import { fetchEvents, resetDemoData, subscribeToStream } from './api';
import GalaxyS25Ultra from './components/GalaxyS25Ultra';
import TicketHubApp from './components/tickethub/TicketHubApp';
import WalletApp from './components/apps/WalletApp';
import SettingsApp from './components/apps/SettingsApp';
import BrowserApp from './components/apps/BrowserApp';
import PlaceholderApps from './components/apps/PlaceholderApps';
import OrganizerPortal from './components/organizer/OrganizerPortal';

export default function App() {
  const [route, setRoute] = useState(() => window.location.pathname);
  const [darkMode, setDarkMode] = useState(true);
  const [isNightStadium, setIsNightStadium] = useState(true);
  const [activeApp, setActiveApp] = useState(null);
  const [events, setEvents] = useState([]);
  const [galleryPhotos, setGalleryPhotos] = useState([]);
  const [savedTickets, setSavedTickets] = useState(() => {
    try {
      const raw = localStorage.getItem('tickethub_wallet');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const loadEvents = useCallback(async () => {
    try {
      const data = await fetchEvents();
      setEvents(data.events || []);
    } catch (err) {
      console.error('Failed to load events:', err);
    }
  }, []);

  useEffect(() => {
    loadEvents();
    const unsubscribe = subscribeToStream((msg) => {
      if (['seat_sold', 'events_updated', 'pricing_updated', 'demo_reset'].includes(msg.type)) {
        loadEvents();
      }
    });
    return unsubscribe;
  }, [loadEvents]);

  useEffect(() => {
    localStorage.setItem('tickethub_wallet', JSON.stringify(savedTickets));
  }, [savedTickets]);

  const handleSaveToWallet = (order) => {
    setSavedTickets((prev) => {
      if (prev.some((t) => t.booking_ref === order.booking_ref)) return prev;
      return [order, ...prev];
    });
  };

  const handleResetDemo = async () => {
    await resetDemoData();
    setSavedTickets([]);
    await loadEvents();
  };

  const navigateRoute = (path) => {
    window.history.pushState({}, '', path);
    setRoute(path);
  };

  if (route.startsWith('/organizer')) {
    return (
      <OrganizerPortal
        events={events}
        onRefresh={loadEvents}
        onBackToSimulator={() => navigateRoute('/')}
      />
    );
  }

  return (
    <GalaxyS25Ultra
      darkMode={darkMode}
      onToggleDarkMode={() => setDarkMode((d) => !d)}
      isNightStadium={isNightStadium}
      onToggleNightStadium={() => setIsNightStadium((n) => !n)}
      onResetDemo={handleResetDemo}
      onOpenDesktopOrganizer={() => navigateRoute('/organizer/login')}
      activeApp={activeApp}
      onOpenApp={(appId) => setActiveApp(appId)}
      onGoHome={() => setActiveApp(null)}
      onGoBack={() => setActiveApp(null)}
      savedTicketsCount={savedTickets.length}
    >
      {activeApp === 'tickethub' && (
        <TicketHubApp
          events={events}
          darkMode={darkMode}
          isNight={isNightStadium}
          onToggleNight={() => setIsNightStadium((n) => !n)}
          onOrderComplete={loadEvents}
          onSaveToWallet={handleSaveToWallet}
          onGoHome={() => setActiveApp(null)}
        />
      )}
      {activeApp === 'wallet' && (
        <WalletApp
          savedTickets={savedTickets}
          onOpenTicketHub={() => setActiveApp('tickethub')}
        />
      )}
      {activeApp === 'settings' && (
        <SettingsApp
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
          onResetDemo={handleResetDemo}
        />
      )}
      {activeApp === 'browser' && (
        <BrowserApp events={events} onRefresh={loadEvents} />
      )}
      {activeApp && !['tickethub', 'wallet', 'settings', 'browser'].includes(activeApp) && (
        <PlaceholderApps
          appId={activeApp}
          onOpenTicketHub={() => setActiveApp('tickethub')}
          galleryPhotos={galleryPhotos}
          onCapturePhoto={(photo) => setGalleryPhotos((prev) => [photo, ...prev])}
        />
      )}
    </GalaxyS25Ultra>
  );
}
