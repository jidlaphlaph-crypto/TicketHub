import React, { useEffect, useRef, useState } from 'react';
import { Lock, Phone, Camera, Ticket, ChevronUp } from 'lucide-react';

function Ripple({ x, y }) {
  return (
    <span
      style={{
        position: 'absolute',
        left: x - 60,
        top: y - 60,
        width: 120,
        height: 120,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255,255,255,0.35) 0%, transparent 70%)',
        pointerEvents: 'none',
        animation: 'rippleBurst 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        zIndex: 1,
      }}
    />
  );
}

export default function OneUI7LockScreen({ onUnlock, onQuickLaunchTicketHub, darkMode }) {
  const [now, setNow] = useState(new Date());
  const [ripples, setRipples] = useState([]);
  // Swipe-up gesture tracking
  const dragStartY = useRef(null);
  const [swipeProgress, setSwipeProgress] = useState(0); // 0..1
  const [unlockAnim, setUnlockAnim] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 5000);
    return () => clearInterval(id);
  }, []);

  const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateStr = now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

  const addRipple = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev, { id, x, y }]);
    setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== id)), 600);
  };

  const doUnlock = () => {
    setUnlockAnim(true);
    setTimeout(() => onUnlock(), 380);
  };

  // Touch swipe-up
  const handleTouchStart = (e) => {
    dragStartY.current = e.touches[0].clientY;
  };
  const handleTouchMove = (e) => {
    if (dragStartY.current === null) return;
    const dy = dragStartY.current - e.touches[0].clientY;
    setSwipeProgress(Math.max(0, Math.min(1, dy / 80)));
  };
  const handleTouchEnd = () => {
    if (swipeProgress > 0.5) doUnlock();
    else setSwipeProgress(0);
    dragStartY.current = null;
  };

  // Mouse drag-up
  const handleMouseDown = (e) => { dragStartY.current = e.clientY; };
  const handleMouseMove = (e) => {
    if (dragStartY.current === null) return;
    const dy = dragStartY.current - e.clientY;
    setSwipeProgress(Math.max(0, Math.min(1, dy / 80)));
  };
  const handleMouseUp = (e) => {
    if (swipeProgress > 0.5) doUnlock();
    else setSwipeProgress(0);
    dragStartY.current = null;
  };

  return (
    <div
      onClick={(e) => { addRipple(e); if (swipeProgress < 0.3) doUnlock(); }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 45,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '48px 22px 28px',
        cursor: 'pointer',
        background: darkMode
          ? 'linear-gradient(160deg, rgba(15,23,42,0.74) 0%, rgba(22,101,52,0.42) 45%, rgba(15,23,42,0.9) 100%)'
          : 'linear-gradient(160deg, rgba(30,64,175,0.62) 0%, rgba(14,165,233,0.5) 48%, rgba(15,23,42,0.78) 100%)',
        backdropFilter: 'blur(18px)',
        color: '#ffffff',
        overflow: 'hidden',
        transform: unlockAnim ? 'scale(1.08) translateY(-8px)' : `translateY(${-swipeProgress * 18}px)`,
        opacity: unlockAnim ? 0 : 1 - swipeProgress * 0.5,
        transition: unlockAnim ? 'transform 0.38s ease, opacity 0.38s ease' : 'none',
      }}
    >
      {/* Ripples */}
      {ripples.map((r) => <Ripple key={r.id} x={r.x} y={r.y} />)}

      {/* Top Lock & Clock */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 14 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: '50%',
            background: 'rgba(255,255,255,0.14)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
            boxShadow: '0 0 20px rgba(255,255,255,0.1)',
          }}
        >
          <Lock size={16} />
        </div>
        <div
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1,
            letterSpacing: '-0.03em',
            textShadow: '0 2px 20px rgba(0,0,0,0.4)',
          }}
        >
          {time}
        </div>
        <div style={{ fontSize: 14, fontWeight: 500, opacity: 0.9, marginTop: 8 }}>{dateStr}</div>

        {/* Match Notification Pill */}
        <div
          onClick={(e) => { e.stopPropagation(); onQuickLaunchTicketHub(); }}
          style={{
            marginTop: 28,
            width: '100%',
            padding: '12px 14px',
            borderRadius: 20,
            background: 'rgba(15, 23, 42, 0.58)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            transition: 'transform 0.15s ease',
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              background: 'linear-gradient(135deg, #dc2626, #16a34a)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Ticket size={18} color="#fff" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 700 }}>TicketHub · Nairobi Matchday</div>
            <div style={{ fontSize: 11, opacity: 0.85, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Kenya vs Tanzania · Talanta Sports City
            </div>
          </div>
          <span style={{ fontSize: 10, opacity: 0.7 }}>Now</span>
        </div>
      </div>

      {/* Swipe progress indicator */}
      <div
        style={{
          position: 'absolute',
          bottom: 90,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 80,
          height: 3,
          borderRadius: 99,
          background: 'rgba(255,255,255,0.2)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${swipeProgress * 100}%`,
            background: 'linear-gradient(90deg, #38bdf8, #4ade80)',
            borderRadius: 99,
            transition: 'width 0.08s linear',
          }}
        />
      </div>

      {/* Bottom Unlock Hint */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 4,
            opacity: 0.85 - swipeProgress * 0.4,
            transform: `translateY(${-swipeProgress * 12}px)`,
            transition: 'transform 0.08s linear',
          }}
        >
          <ChevronUp size={18} style={{ animation: 'bounceUp 1.6s ease-in-out infinite' }} />
          <span style={{ fontSize: 12, fontWeight: 500, letterSpacing: '0.02em' }}>
            Swipe up to unlock
          </span>
        </div>

        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 6px' }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Phone size={18} />
          </div>
          <div style={{ width: 110, height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.45)' }} />
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.16)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Camera size={18} />
          </div>
        </div>
      </div>
    </div>
  );
}
