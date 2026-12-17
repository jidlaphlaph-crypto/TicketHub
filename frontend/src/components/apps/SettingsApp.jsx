import React, { useState } from 'react';
import { Moon, Sun, RotateCcw, Smartphone, CheckCircle2 } from 'lucide-react';

export default function SettingsApp({ darkMode, onToggleDarkMode, onResetDemo }) {
  const [resetDone, setResetDone] = useState(false);

  const handleReset = async () => {
    await onResetDemo();
    setResetDone(true);
    setTimeout(() => setResetDone(false), 2500);
  };

  const bg = darkMode ? '#090d16' : '#f1f5f9';
  const cardBg = darkMode ? '#1e293b' : '#ffffff';
  const text = darkMode ? '#f8fafc' : '#0f172a';
  const sub = darkMode ? '#94a3b8' : '#64748b';

  return (
    <div
      className="phone-scroll"
      style={{
        flex: 1,
        background: bg,
        color: text,
        padding: '16px',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800 }}>Settings</div>

      {/* Display / Dark Mode */}
      <div style={{ borderRadius: 20, background: cardBg, padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {darkMode ? <Moon size={18} color="#38bdf8" /> : <Sun size={18} color="#f59e0b" />}
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Dark Mode</div>
              <div style={{ fontSize: 11, color: sub }}>{darkMode ? 'AMOLED Dark enabled' : 'Light theme enabled'}</div>
            </div>
          </div>

          <button
            onClick={onToggleDarkMode}
            style={{
              width: 46,
              height: 26,
              borderRadius: 99,
              border: 'none',
              background: darkMode ? '#3b82f6' : '#cbd5e1',
              position: 'relative',
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
          >
            <span
              style={{
                position: 'absolute',
                top: 3,
                left: darkMode ? 23 : 3,
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: '#ffffff',
                transition: 'left 0.2s',
              }}
            />
          </button>
        </div>
      </div>

      {/* Demo Data Management */}
      <div style={{ borderRadius: 20, background: cardBg, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontSize: 13, fontWeight: 700 }}>TicketHub Demo Data</div>
        <div style={{ fontSize: 11, color: sub, lineHeight: 1.45 }}>
          Reset SQLite database back to default seeded matches, stand prices, and initial sold seats.
        </div>
        <button
          onClick={handleReset}
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            border: 'none',
            background: resetDone ? '#10b981' : '#ef4444',
            color: '#fff',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          {resetDone ? <CheckCircle2 size={15} /> : <RotateCcw size={15} />}
          {resetDone ? 'Demo Data Reset!' : 'Reset Demo Data'}
        </button>
      </div>

      {/* About Phone */}
      <div style={{ borderRadius: 20, background: cardBg, padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Smartphone size={22} color="#38bdf8" />
        <div>
          <div style={{ fontSize: 13, fontWeight: 700 }}>Galaxy S25 Ultra</div>
          <div style={{ fontSize: 11, color: sub }}>One UI 7.0 · Android 15 · Simulator</div>
        </div>
      </div>
    </div>
  );
}
