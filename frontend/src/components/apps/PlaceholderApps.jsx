import React, { useState } from 'react';
import { Phone, MessageSquare, Camera, Image as ImageIcon, MapPin, Calendar, Music, Navigation, Check } from 'lucide-react';

export default function PlaceholderApps({
  appId,
  onOpenTicketHub,
  galleryPhotos = [],
  onCapturePhoto,
}) {
  const [justCaptured, setJustCaptured] = useState(false);

  if (appId === 'maps') {
    return (
      <div style={{ flex: 1, background: '#090d16', color: '#f8fafc', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
          <MapPin size={18} color="#10b981" /> Nairobi Maps
        </div>

        {/* Stylized Ngong Road -> Talanta Stadium Map */}
        <div
          style={{
            flex: 1,
            borderRadius: 20,
            background: 'linear-gradient(160deg, #0f172a 0%, #1e293b 100%)',
            border: '1px solid rgba(255,255,255,0.12)',
            position: 'relative',
            overflow: 'hidden',
            padding: 14,
          }}
        >
          <svg viewBox="0 0 260 220" style={{ width: '100%', height: '100%' }}>
            {/* Jamhuri Park green zone */}
            <rect x="20" y="20" width="220" height="90" rx="18" fill="rgba(22, 163, 74, 0.18)" />
            {/* Ngong Road Highway */}
            <path d="M 10 170 Q 130 140 250 110" stroke="#475569" strokeWidth="12" fill="none" />
            <path d="M 10 170 Q 130 140 250 110" stroke="#38bdf8" strokeWidth="3.5" strokeDasharray="6 4" fill="none" />
            {/* Talanta Stadium Pin */}
            <circle cx="165" cy="78" r="24" fill="rgba(220, 38, 38, 0.25)" stroke="#dc2626" strokeWidth="2" />
            <circle cx="165" cy="78" r="7" fill="#dc2626" />
            <text x="165" y="45" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">
              Talanta Sports City
            </text>
            <text x="80" y="185" fill="#94a3b8" fontSize="9">
              Ngong Road (14 min)
            </text>
          </svg>
        </div>

        <div style={{ padding: 12, borderRadius: 16, background: '#1e293b', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Talanta Sports City Stadium</div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>Ngong Rd, Jamhuri Park · 6.2 km</div>
          </div>
          <button
            onClick={onOpenTicketHub}
            style={{
              padding: '8px 12px',
              borderRadius: 12,
              border: 'none',
              background: '#16a34a',
              color: '#fff',
              fontSize: 11,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              cursor: 'pointer',
            }}
          >
            <Navigation size={12} /> 3D View
          </button>
        </div>
      </div>
    );
  }

  if (appId === 'camera') {
    return (
      <div style={{ flex: 1, background: '#020617', color: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 14 }}>
        <div style={{ fontSize: 11, color: '#94a3b8', textAlign: 'center', fontWeight: 600 }}>
          200MP · TALANTA STADIUM VIEWFINDER
        </div>

        <div
          style={{
            flex: 1,
            margin: '10px 0',
            borderRadius: 18,
            background: 'linear-gradient(180deg, #0c4a6e 0%, #0f172a 55%, #166534 100%)',
            border: '1px solid rgba(255,255,255,0.2)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            position: 'relative',
          }}
        >
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 800 }}>
            Talanta Sports City
          </div>
          <div style={{ fontSize: 11, color: '#cbd5e1' }}>Ngong Road · Nairobi Night Match</div>
          {justCaptured && (
            <div style={{ position: 'absolute', bottom: 12, padding: '5px 12px', borderRadius: 99, background: '#10b981', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
              <Check size={12} /> Saved to Gallery!
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 6 }}>
          <button
            onClick={() => {
              onCapturePhoto?.({
                id: Date.now(),
                title: 'Talanta Stadium · Ngong Rd',
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              });
              setJustCaptured(true);
              setTimeout(() => setJustCaptured(false), 1800);
            }}
            style={{
              width: 58,
              height: 58,
              borderRadius: '50%',
              border: '4px solid #fff',
              background: '#e2e8f0',
              cursor: 'pointer',
            }}
            title="Capture Snapshot to Gallery"
          />
        </div>
      </div>
    );
  }

  if (appId === 'gallery') {
    return (
      <div className="phone-scroll" style={{ flex: 1, background: '#090d16', color: '#f8fafc', padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
          <ImageIcon size={18} color="#ec4899" /> Gallery ({galleryPhotos.length})
        </div>
        {galleryPhotos.length === 0 ? (
          <div style={{ marginTop: 30, textAlign: 'center', fontSize: 12, color: '#94a3b8' }}>
            No snapshots yet. Open Camera to capture a Talanta Stadium photo!
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {galleryPhotos.map((p) => (
              <div key={p.id} style={{ borderRadius: 14, padding: 10, height: 110, background: 'linear-gradient(135deg, #0c4a6e, #166534)', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                <div style={{ fontSize: 11, fontWeight: 700 }}>{p.title}</div>
                <div style={{ fontSize: 9, opacity: 0.75 }}>{p.time}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const APP_META = {
    phone: { title: 'Phone', icon: Phone, color: '#22c55e', desc: 'Talanta Stadium Box Office (+254 20 271 0000)' },
    messages: { title: 'Messages', icon: MessageSquare, color: '#3b82f6', desc: 'M-PESA & TicketHub: Ready for AFCON 2027 at Talanta!' },
    calendar: { title: 'Calendar', icon: Calendar, color: '#f59e0b', desc: 'Sat, 19 Jun · Kenya vs Tanzania (17:00 EAT)' },
    music: { title: 'Music', icon: Music, color: '#8b5cf6', desc: 'Harambee Stars Matchday Mix · Galaxy Buds3 Pro' },
  };
  const meta = APP_META[appId] || APP_META.phone;
  const Icon = meta.icon;

  return (
    <div style={{ flex: 1, background: '#090d16', color: '#f8fafc', padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 14 }}>
      <div style={{ width: 64, height: 64, borderRadius: 20, background: meta.color, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 26px rgba(0,0,0,0.4)' }}>
        <Icon size={30} color="#fff" />
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800 }}>{meta.title}</div>
      <div style={{ fontSize: 13, color: '#94a3b8', maxWidth: 240, lineHeight: 1.5 }}>{meta.desc}</div>
      <button
        onClick={onOpenTicketHub}
        style={{
          marginTop: 8,
          padding: '10px 18px',
          borderRadius: 14,
          border: 'none',
          background: 'linear-gradient(135deg, #16a34a 0%, #0d9488 100%)',
          color: '#fff',
          fontSize: 12,
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        Open TicketHub 3D
      </button>
    </div>
  );
}
