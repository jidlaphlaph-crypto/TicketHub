import React from 'react';
import { Lock, RotateCw } from 'lucide-react';
import OrganizerPortal from '../organizer/OrganizerPortal';

export default function BrowserApp({ events, onRefresh }) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#0f172a', overflow: 'hidden' }}>
      {/* Samsung Internet Address Bar */}
      <div
        style={{
          padding: '8px 12px',
          background: '#1e293b',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <div
          style={{
            flex: 1,
            padding: '6px 12px',
            borderRadius: 99,
            background: '#0f172a',
            color: '#cbd5e1',
            fontSize: 11,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <Lock size={11} color="#10b981" />
          <span>tickethub.local/organizer</span>
        </div>
        <button
          onClick={onRefresh}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <RotateCw size={14} />
        </button>
      </div>

      {/* Organizer Portal inside Mobile Browser */}
      <div className="phone-scroll" style={{ flex: 1, overflowY: 'auto' }}>
        <OrganizerPortal events={events} onRefresh={onRefresh} compact />
      </div>
    </div>
  );
}
