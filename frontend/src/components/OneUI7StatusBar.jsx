import React, { useEffect, useState } from 'react';
import { Wifi, Signal, BatteryCharging, ChevronDown } from 'lucide-react';

export default function OneUI7StatusBar({ lightText = true, onOpenQuickSettings }) {
  const [timeStr, setTimeStr] = useState(() => {
    const d = new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  });

  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date();
      setTimeStr(d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    }, 10000);
    return () => clearInterval(id);
  }, []);

  const color = lightText ? '#f8fafc' : '#0f172a';

  return (
    <div
      onClick={onOpenQuickSettings}
      title="Tap or pull down for One UI 7 Quick Settings"
      style={{
        height: 32,
        padding: '0 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        fontSize: 12,
        fontWeight: 600,
        color,
        position: 'relative',
        zIndex: 60,
        flexShrink: 0,
        cursor: 'pointer',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <span>{timeStr}</span>
        <ChevronDown size={11} opacity={0.55} />
      </div>

      {/* Space for centered punch-hole camera */}
      <div style={{ width: 28 }} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.02em' }}>5G</span>
        <Signal size={13} strokeWidth={2.4} />
        <Wifi size={13} strokeWidth={2.4} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <span style={{ fontSize: 10, fontWeight: 600 }}>94%</span>
          <BatteryCharging size={15} strokeWidth={2.2} />
        </div>
      </div>
    </div>
  );
}
