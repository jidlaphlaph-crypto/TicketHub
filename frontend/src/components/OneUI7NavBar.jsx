import React, { useState } from 'react';
import { Square, Circle, ChevronLeft } from 'lucide-react';

function Ripple({ x, y }) {
  return (
    <span
      style={{
        position: 'absolute',
        left: x - 48,
        top: y - 48,
        width: 96,
        height: 96,
        borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255,255,255,0.4) 0%, transparent 70%)',
        pointerEvents: 'none',
        animation: 'rippleBurst 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        zIndex: 1,
      }}
    />
  );
}

function NavKey({ onClick, title, children, color }) {
  const [ripples, setRipples] = useState([]);
  const [pressed, setPressed] = useState(false);

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev, { id, x, y }]);
    setPressed(true);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
      setPressed(false);
    }, 520);
    onClick?.();
  };

  return (
    <div
      title={title}
      onClick={handleClick}
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: 'transparent',
        border: 'none',
        color,
        cursor: 'pointer',
        padding: '6px 18px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 99,
        transform: pressed ? 'scale(0.84)' : 'scale(1)',
        transition: 'transform 0.13s cubic-bezier(0.34, 1.56, 0.64, 1)',
      }}
    >
      {children}
      {ripples.map((r) => <Ripple key={r.id} x={r.x} y={r.y} />)}
    </div>
  );
}

export default function OneUI7NavBar({ onRecents, onHome, onBack, lightIcons = true, soundEnabled }) {
  const color = lightIcons ? 'rgba(255, 255, 255, 0.85)' : 'rgba(15, 23, 42, 0.78)';

  return (
    <div
      style={{
        height: 40,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-around',
        padding: '0 28px',
        background: lightIcons ? 'rgba(2, 6, 23, 0.72)' : 'rgba(248, 250, 252, 0.88)',
        backdropFilter: 'blur(14px)',
        borderTop: lightIcons ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(15,23,42,0.08)',
        flexShrink: 0,
        zIndex: 60,
      }}
    >
      <NavKey onClick={onRecents} title="Recents" color={color}>
        <Square size={15} strokeWidth={2.2} />
      </NavKey>
      <NavKey onClick={onHome} title="Home" color={color}>
        <Circle size={15} strokeWidth={2.4} />
      </NavKey>
      <NavKey onClick={onBack} title="Back" color={color}>
        <ChevronLeft size={19} strokeWidth={2.4} />
      </NavKey>
    </div>
  );
}
