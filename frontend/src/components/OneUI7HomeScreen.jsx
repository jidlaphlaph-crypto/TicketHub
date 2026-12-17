import React, { useEffect, useState } from 'react';
import {
  Ticket,
  Wallet,
  Globe,
  Settings,
  Image as ImageIcon,
  MapPin,
  Phone,
  MessageSquare,
  Camera,
  CloudSun,
  Calendar,
  Music,
} from 'lucide-react';

export default function OneUI7HomeScreen({ onOpenApp, darkMode, savedTicketsCount }) {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateStr = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  const apps = [
    {
      id: 'tickethub',
      name: 'TicketHub',
      icon: Ticket,
      gradient: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)',
      featured: true,
    },
    {
      id: 'wallet',
      name: 'Wallet',
      icon: Wallet,
      gradient: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
      badge: savedTicketsCount > 0 ? savedTicketsCount : null,
    },
    {
      id: 'browser',
      name: 'Internet',
      icon: Globe,
      gradient: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
    },
    {
      id: 'settings',
      name: 'Settings',
      icon: Settings,
      gradient: 'linear-gradient(135deg, #475569 0%, #64748b 100%)',
    },
    {
      id: 'gallery',
      name: 'Gallery',
      icon: ImageIcon,
      gradient: 'linear-gradient(135deg, #ec4899 0%, #f43f5e 100%)',
    },
    {
      id: 'maps',
      name: 'Maps',
      icon: MapPin,
      gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    },
    {
      id: 'calendar',
      name: 'Calendar',
      icon: Calendar,
      gradient: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
    },
    {
      id: 'music',
      name: 'Music',
      icon: Music,
      gradient: 'linear-gradient(135deg, #8b5cf6 0%, #d946ef 100%)',
    },
  ];

  const dockApps = [
    { id: 'phone', name: 'Phone', icon: Phone, gradient: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' },
    { id: 'messages', name: 'Messages', icon: MessageSquare, gradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)' },
    { id: 'browser', name: 'Internet', icon: Globe, gradient: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)' },
    { id: 'camera', name: 'Camera', icon: Camera, gradient: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)' },
  ];

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '10px 18px 14px',
        color: '#ffffff',
        position: 'relative',
      }}
    >
      {/* One UI 7 Weather & Clock Widget */}
      <div
        style={{
          marginTop: 6,
          padding: '16px 18px',
          borderRadius: 24,
          background: darkMode ? 'rgba(15, 23, 42, 0.45)' : 'rgba(255, 255, 255, 0.22)',
          backdropFilter: 'blur(18px)',
          border: '1px solid rgba(255, 255, 255, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.14)',
        }}
      >
        <div>
          <div
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 36,
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: '-0.02em',
            }}
          >
            {time}
          </div>
          <div style={{ fontSize: 12, opacity: 0.9, marginTop: 4 }}>{dateStr}</div>
          <div style={{ fontSize: 11, opacity: 0.78, marginTop: 2 }}>Nairobi · Talanta Stadium</div>
        </div>
        <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <CloudSun size={28} color="#fde047" />
          <div style={{ fontSize: 20, fontWeight: 700, marginTop: 4 }}>23°C</div>
          <div style={{ fontSize: 10, opacity: 0.8 }}>Golden Hour</div>
        </div>
      </div>

      {/* App Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '18px 10px',
          marginTop: 18,
          marginBottom: 'auto',
          paddingTop: 10,
        }}
      >
        {apps.map((app) => {
          const Icon = app.icon;
          return (
            <button
              key={app.id}
              onClick={() => onOpenApp(app.id)}
              style={{
                background: 'transparent',
                border: 'none',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
                color: '#fff',
                position: 'relative',
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 17, // Samsung One UI squircle feel
                  background: app.gradient,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: app.featured
                    ? '0 8px 22px rgba(37, 99, 235, 0.55), 0 0 0 2px rgba(255,255,255,0.45)'
                    : '0 6px 14px rgba(0, 0, 0, 0.28)',
                  transition: 'transform 0.16s ease',
                  position: 'relative',
                }}
              >
                <Icon size={25} color="#fff" strokeWidth={2.1} />
                {app.badge && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -5,
                      minWidth: 18,
                      height: 18,
                      borderRadius: 99,
                      background: '#10b981',
                      color: '#fff',
                      fontSize: 10,
                      fontWeight: 700,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 5px',
                      border: '2px solid #0f172a',
                    }}
                  >
                    {app.badge}
                  </span>
                )}
              </div>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: app.featured ? 700 : 500,
                  textShadow: '0 1px 4px rgba(0,0,0,0.6)',
                }}
              >
                {app.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Quick Hint Pill */}
      <div
        onClick={() => onOpenApp('tickethub')}
        style={{
          marginBottom: 14,
          padding: '9px 14px',
          borderRadius: 16,
          background: 'rgba(15, 23, 42, 0.5)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(56, 189, 248, 0.35)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          cursor: 'pointer',
          fontSize: 11,
        }}
      >
        <span style={{ fontWeight: 600, color: '#e0f2fe' }}>Tap TicketHub to enter 3D Stadium</span>
        <span style={{ color: '#38bdf8', fontWeight: 700 }}>Launch →</span>
      </div>

      {/* Bottom Dock */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 10,
          padding: '10px 8px',
          borderRadius: 24,
          background: darkMode ? 'rgba(15, 23, 42, 0.5)' : 'rgba(255, 255, 255, 0.2)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.14)',
        }}
      >
        {dockApps.map((app) => {
          const Icon = app.icon;
          return (
            <button
              key={app.id}
              onClick={() => onOpenApp(app.id)}
              style={{
                background: 'transparent',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  background: app.gradient,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)',
                }}
              >
                <Icon size={22} color="#fff" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
