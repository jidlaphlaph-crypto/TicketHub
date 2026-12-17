/**
 * GalaxyS25Ultra.jsx – Upgraded with One UI 7 Tactile Micro-Interactions
 *
 * New features:
 *  • Material You touch-ripple system (radial-gradient burst at exact (x,y))
 *  • Spring scale-down on tap (0.96) with CSS transition
 *  • Volume/Power buttons depress physically (translateX) on click
 *  • Floating One UI 7 volume pill HUD with animated level bar
 *  • Power button → lock-screen wake/sleep animation
 *  • S Pen pop-out with glowing precision cursor tip
 *  • Lock-screen swipe-up to unlock gesture
 *  • Status bar pull-down for One UI 7 Quick Settings
 *  • Web Audio API soft click sound (muted by default; toggle via sound icon)
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Moon,
  Sun,
  RotateCcw,
  Monitor,
  Smartphone,
  X,
  Wifi,
  Signal,
  Volume2,
  VolumeX,
  Box,
  PenTool,
  Bell,
  Zap,
} from 'lucide-react';
import OneUI7StatusBar from './OneUI7StatusBar';
import OneUI7LockScreen from './OneUI7LockScreen';
import OneUI7HomeScreen from './OneUI7HomeScreen';
import OneUI7NavBar from './OneUI7NavBar';

// ── Soft click sound via Web Audio API ───────────────────────────────────────
let audioCtx = null;
function playTapSound() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.06);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.065);
  } catch (_) {}
}

// ── Ripple component ──────────────────────────────────────────────────────────
function Ripple({ x, y, color = 'rgba(255,255,255,0.35)' }) {
  return (
    <span
      style={{
        position: 'absolute',
        left: x - 60,
        top: y - 60,
        width: 120,
        height: 120,
        borderRadius: '50%',
        background: `radial-gradient(circle, ${color} 0%, transparent 70%)`,
        pointerEvents: 'none',
        animation: 'rippleBurst 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        zIndex: 999,
      }}
    />
  );
}

// ── Hook: add ripple on any tappable element ──────────────────────────────────
function useRipple(soundEnabled) {
  const [ripples, setRipples] = useState([]);
  const addRipple = useCallback(
    (e, color) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const id = Date.now() + Math.random();
      setRipples((prev) => [...prev, { id, x, y, color }]);
      if (soundEnabled) playTapSound();
      setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== id)), 600);
    },
    [soundEnabled]
  );
  return { ripples, addRipple };
}

// ── Ripple-aware button wrapper ───────────────────────────────────────────────
function TapButton({ onClick, style, className, children, rippleColor, soundEnabled, title }) {
  const { ripples, addRipple } = useRipple(soundEnabled);
  const [pressed, setPressed] = useState(false);

  const handleClick = (e) => {
    addRipple(e, rippleColor);
    setPressed(true);
    setTimeout(() => setPressed(false), 160);
    onClick?.(e);
  };

  return (
    <div
      className={className}
      title={title}
      onClick={handleClick}
      style={{
        position: 'relative',
        overflow: 'hidden',
        cursor: 'pointer',
        transform: pressed ? 'scale(0.96)' : 'scale(1)',
        transition: 'transform 0.14s cubic-bezier(0.34, 1.56, 0.64, 1)',
        ...style,
      }}
    >
      {children}
      {ripples.map((r) => (
        <Ripple key={r.id} x={r.x} y={r.y} color={r.rippleColor ?? rippleColor ?? 'rgba(255,255,255,0.3)'} />
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function GalaxyS25Ultra({
  darkMode,
  onToggleDarkMode,
  isNightStadium,
  onToggleNightStadium,
  onResetDemo,
  onOpenDesktopOrganizer,
  activeApp,
  onOpenApp,
  onGoHome,
  onGoBack,
  savedTicketsCount,
  children,
}) {
  const [locked, setLocked] = useState(false);
  const [showRecents, setShowRecents] = useState(false);
  const [showQuickSettings, setShowQuickSettings] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [volume, setVolume] = useState(72);
  const [showVolumeHud, setShowVolumeHud] = useState(false);
  const [tilted3D, setTilted3D] = useState(false);
  const [sPenActive, setSPenActive] = useState(false);
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Button depress state
  const [volUpPressed, setVolUpPressed] = useState(false);
  const [volDownPressed, setVolDownPressed] = useState(false);
  const [powerPressed, setPowerPressed] = useState(false);
  const [sPenPressed, setSPenPressed] = useState(false);

  // Lock-screen wake animation
  const [wakeAnim, setWakeAnim] = useState(false);

  // Status-bar drag-to-pull
  const statusBarDragStart = useRef(null);

  useEffect(() => {
    if (!showVolumeHud) return;
    const t = setTimeout(() => setShowVolumeHud(false), 2200);
    return () => clearTimeout(t);
  }, [showVolumeHud, volume]);

  const adjustVolume = (delta) => {
    setVolume((v) => Math.max(0, Math.min(100, v + delta)));
    setShowVolumeHud(true);
  };

  const handlePower = () => {
    setPowerPressed(true);
    setTimeout(() => setPowerPressed(false), 180);
    if (!locked) {
      // Lock → trigger wake animation
      setLocked(true);
      setWakeAnim(false);
    } else {
      setWakeAnim(true);
      setTimeout(() => setLocked(false), 480);
    }
  };

  const handleVolUp = () => {
    setVolUpPressed(true);
    setTimeout(() => setVolUpPressed(false), 180);
    adjustVolume(10);
    if (soundEnabled) playTapSound();
  };

  const handleVolDown = () => {
    setVolDownPressed(true);
    setTimeout(() => setVolDownPressed(false), 180);
    adjustVolume(-10);
    if (soundEnabled) playTapSound();
  };

  const handleSPen = () => {
    setSPenPressed(true);
    setTimeout(() => setSPenPressed(false), 180);
    setSPenActive((s) => !s);
  };

  // Status bar drag-down gesture
  const handleStatusBarTouchStart = (e) => {
    statusBarDragStart.current = e.touches?.[0]?.clientY ?? e.clientY;
  };
  const handleStatusBarTouchEnd = (e) => {
    const endY = e.changedTouches?.[0]?.clientY ?? e.clientY;
    if (statusBarDragStart.current !== null && endY - statusBarDragStart.current > 30) {
      setShowQuickSettings(true);
    }
    statusBarDragStart.current = null;
  };

  const wallpaper = darkMode
    ? 'radial-gradient(circle at 20% 20%, #1d4ed8 0%, #0f172a 48%, #020617 100%)'
    : 'radial-gradient(circle at 25% 15%, #38bdf8 0%, #2563eb 45%, #1e1b4b 100%)';

  const isLightApp = !activeApp ? false : activeApp === 'settings' && !darkMode;

  const { ripples: screenRipples, addRipple: addScreenRipple } = useRipple(soundEnabled);

  return (
    <div className={`stage-bg ${darkMode ? 'dark' : 'light'}`}>
      {/* Floating Studio Controls */}
      <div
        style={{
          position: 'fixed',
          top: 16,
          right: 18,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          zIndex: 80,
          flexWrap: 'wrap',
        }}
      >
        <TapButton
          onClick={() => setTilted3D((t) => !t)}
          className={darkMode ? 'glass-dark' : 'glass-light'}
          soundEnabled={soundEnabled}
          style={{
            padding: '8px 12px',
            borderRadius: 99,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 600,
            color: tilted3D ? '#38bdf8' : darkMode ? '#f8fafc' : '#0f172a',
          }}
        >
          <Box size={14} />
          {tilted3D ? 'Flat View' : '3D Tilt'}
        </TapButton>

        <TapButton
          onClick={onToggleDarkMode}
          className={darkMode ? 'glass-dark' : 'glass-light'}
          soundEnabled={soundEnabled}
          style={{
            padding: '8px 12px',
            borderRadius: 99,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 600,
            color: darkMode ? '#f8fafc' : '#0f172a',
          }}
        >
          {darkMode ? <Sun size={14} /> : <Moon size={14} />}
          {darkMode ? 'Light Mode' : 'Dark Mode'}
        </TapButton>

        <TapButton
          onClick={onResetDemo}
          className={darkMode ? 'glass-dark' : 'glass-light'}
          soundEnabled={soundEnabled}
          style={{
            padding: '8px 12px',
            borderRadius: 99,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 600,
            color: darkMode ? '#f8fafc' : '#0f172a',
          }}
        >
          <RotateCcw size={14} />
          Reset Demo
        </TapButton>

        <TapButton
          onClick={onOpenDesktopOrganizer}
          className={darkMode ? 'glass-dark' : 'glass-light'}
          soundEnabled={soundEnabled}
          style={{
            padding: '8px 12px',
            borderRadius: 99,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            fontWeight: 600,
            color: '#38bdf8',
          }}
        >
          <Monitor size={14} />
          Organizer Portal
        </TapButton>

        {/* Sound toggle */}
        <TapButton
          onClick={() => setSoundEnabled((s) => !s)}
          className={darkMode ? 'glass-dark' : 'glass-light'}
          soundEnabled={false}
          style={{
            padding: '8px 10px',
            borderRadius: 99,
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            fontSize: 11,
            fontWeight: 600,
            color: soundEnabled ? '#4ade80' : darkMode ? '#64748b' : '#94a3b8',
          }}
          title={soundEnabled ? 'Tap sounds ON' : 'Tap sounds OFF'}
        >
          {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
        </TapButton>
      </div>

      {/* Device Label */}
      <div
        style={{
          position: 'fixed',
          top: 18,
          left: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          opacity: 0.78,
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        <Smartphone size={15} />
        <span>Galaxy S25 Ultra · Titanium Silverblue</span>
      </div>

      {/* S25 Ultra Hardware Frame */}
      <div className={`s25-wrapper ${tilted3D ? 'tilted' : ''}`}>
        <div className="s25-frame">
          {/* Antenna bands */}
          <div className="s25-antenna top-left" />
          <div className="s25-antenna top-right" />
          <div className="s25-antenna bot-left" />
          <div className="s25-antenna bot-right" />

          {/* Earpiece */}
          <div className="s25-earpiece" />

          {/* Volume Up – physically depresses */}
          <div
            className="s25-btn-vol-up"
            title="Volume Up"
            onClick={handleVolUp}
            style={{
              transform: volUpPressed ? 'translateX(-2px) scaleX(0.75)' : 'translateX(0) scaleX(1)',
              transition: 'transform 0.1s ease',
            }}
          />
          {/* Volume Down */}
          <div
            className="s25-btn-vol-down"
            title="Volume Down"
            onClick={handleVolDown}
            style={{
              transform: volDownPressed ? 'translateX(-2px) scaleX(0.75)' : 'translateX(0) scaleX(1)',
              transition: 'transform 0.1s ease',
            }}
          />
          {/* Power button */}
          <div
            className="s25-btn-power"
            title="Power / Lock Screen"
            onClick={handlePower}
            style={{
              transform: powerPressed ? 'translateX(-2px) scaleX(0.75)' : 'translateX(0) scaleX(1)',
              transition: 'transform 0.12s ease',
              background: powerPressed
                ? 'linear-gradient(to bottom, #38bdf8, #2563eb, #93c5fd)'
                : undefined,
            }}
          />

          {/* Bottom edge hardware */}
          <div className="s25-bottom-edge">
            <div className="s25-speaker-grille" />
            <div className="s25-usbc" />
            {/* S Pen Silo – pops out with spring + glow */}
            <div
              className={`s25-spen-silo ${sPenActive ? 'ejected' : ''}`}
              title={sPenActive ? 'Dock S Pen' : 'Pop out S Pen Precision Pointer'}
              onClick={handleSPen}
              style={{
                transform: sPenPressed
                  ? 'translateY(10px) scale(1.12)'
                  : sPenActive
                  ? 'translateY(8px)'
                  : 'translateY(0)',
                boxShadow: sPenActive
                  ? '0 0 16px rgba(56,189,248,0.9), 0 0 32px rgba(56,189,248,0.4)'
                  : undefined,
                pointerEvents: 'auto',
              }}
            />
          </div>

          {/* Screen */}
          <div
            className="s25-screen"
            onMouseMove={(e) => {
              if (!sPenActive) return;
              const rect = e.currentTarget.getBoundingClientRect();
              setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            }}
            onClick={(e) => {
              // Global screen tap ripple when no child stops propagation
              if (!locked) addScreenRipple(e);
            }}
            onTouchStart={handleStatusBarTouchStart}
            onTouchEnd={handleStatusBarTouchEnd}
            style={{
              background: wallpaper,
              filter: `brightness(${0.45 + (brightness / 100) * 0.55})`,
              cursor: sPenActive ? 'crosshair' : 'default',
            }}
          >
            {/* Punch-hole camera */}
            <div className="s25-punch-hole" />

            {/* Global screen ripples */}
            {screenRipples.map((r) => (
              <Ripple key={r.id} x={r.x} y={r.y} color="rgba(255,255,255,0.22)" />
            ))}

            {/* S Pen floating precision cursor */}
            {sPenActive && (
              <div
                style={{
                  position: 'absolute',
                  left: cursorPos.x - 12,
                  top: cursorPos.y - 12,
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: '2px solid #38bdf8',
                  background: 'rgba(56, 189, 248, 0.22)',
                  boxShadow: '0 0 18px rgba(56, 189, 248, 0.9)',
                  pointerEvents: 'none',
                  zIndex: 95,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'left 0.04s linear, top 0.04s linear',
                }}
              >
                <PenTool size={10} color="#fff" />
              </div>
            )}

            {/* Top Status Bar – drag-down for quick settings */}
            <div
              onMouseDown={(e) => { statusBarDragStart.current = e.clientY; }}
              onMouseUp={(e) => {
                if (statusBarDragStart.current !== null && e.clientY - statusBarDragStart.current > 20) {
                  setShowQuickSettings(true);
                }
                statusBarDragStart.current = null;
              }}
            >
              <OneUI7StatusBar
                lightText={!isLightApp}
                onOpenQuickSettings={() => setShowQuickSettings((q) => !q)}
              />
            </div>

            {/* One UI 7 Volume Pill HUD */}
            {showVolumeHud && (
              <div
                className="fade-in-up"
                style={{
                  position: 'absolute',
                  right: 10,
                  top: '20%',
                  width: 38,
                  padding: '12px 7px',
                  borderRadius: 99,
                  background: 'rgba(15, 23, 42, 0.88)',
                  backdropFilter: 'blur(18px)',
                  border: '1px solid rgba(255,255,255,0.18)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 8,
                  zIndex: 90,
                  boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                }}
              >
                <Volume2 size={13} color="#38bdf8" />
                <div
                  style={{
                    width: 7,
                    height: 90,
                    borderRadius: 99,
                    background: 'rgba(255,255,255,0.14)',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      height: `${volume}%`,
                      background: 'linear-gradient(to top, #38bdf8, #60a5fa)',
                      borderRadius: 99,
                      transition: 'height 0.18s ease',
                    }}
                  />
                </div>
                <span style={{ fontSize: 9, color: '#94a3b8', fontWeight: 700 }}>{volume}</span>
              </div>
            )}

            {/* One UI 7 Quick Settings Shade */}
            {showQuickSettings && (
              <div
                onClick={() => setShowQuickSettings(false)}
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(2, 6, 23, 0.72)',
                  backdropFilter: 'blur(20px)',
                  zIndex: 75,
                  padding: '44px 14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    borderRadius: 24,
                    background: 'rgba(30, 41, 59, 0.88)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    color: '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 700 }}>One UI 7 Quick Settings</span>
                    <TapButton
                      onClick={() => setShowQuickSettings(false)}
                      soundEnabled={soundEnabled}
                      style={{ background: 'transparent', border: 'none', color: '#94a3b8', padding: 2 }}
                    >
                      <X size={16} />
                    </TapButton>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {[
                      { label: 'Wi-Fi', icon: Wifi, active: true, onClick: () => {} },
                      { label: '5G', icon: Signal, active: true, onClick: () => {} },
                      { label: 'Dark UI', icon: Moon, active: darkMode, onClick: onToggleDarkMode },
                      { label: 'Night Mode', icon: Sun, active: isNightStadium, onClick: onToggleNightStadium },
                      { label: 'DND', icon: Bell, active: false, onClick: () => {} },
                      { label: 'Ultra', icon: Zap, active: true, onClick: () => {} },
                    ].map((tile) => {
                      const Icon = tile.icon;
                      return (
                        <TapButton
                          key={tile.label}
                          onClick={tile.onClick}
                          soundEnabled={soundEnabled}
                          rippleColor="rgba(255,255,255,0.4)"
                          style={{
                            padding: '10px 4px',
                            borderRadius: 16,
                            border: 'none',
                            background: tile.active ? '#2563eb' : 'rgba(255,255,255,0.08)',
                            color: '#fff',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 10,
                            fontWeight: 600,
                          }}
                        >
                          <Icon size={16} />
                          <span>{tile.label}</span>
                        </TapButton>
                      );
                    })}
                  </div>

                  {/* Brightness slider */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Sun size={14} color="#fde047" />
                    <input
                      type="range"
                      min="30"
                      max="100"
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      style={{ flex: 1, accentColor: '#38bdf8' }}
                    />
                    <span style={{ fontSize: 10, width: 28, textAlign: 'right' }}>{brightness}%</span>
                  </div>
                </div>
              </div>
            )}

            {/* Lock-screen wake animation flash */}
            {wakeAnim && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(255,255,255,0.18)',
                  pointerEvents: 'none',
                  zIndex: 200,
                  animation: 'wakeFlash 0.45s ease-out forwards',
                }}
              />
            )}

            {/* Main Viewport */}
            <div style={{ flex: 1, position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              {activeApp ? (
                <div
                  key={activeApp}
                  className="app-launch-anim"
                  style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}
                >
                  {children}
                </div>
              ) : (
                <OneUI7HomeScreen
                  onOpenApp={(id) => {
                    setShowRecents(false);
                    onOpenApp(id);
                  }}
                  darkMode={darkMode}
                  savedTicketsCount={savedTicketsCount}
                  soundEnabled={soundEnabled}
                />
              )}

              {/* Lock Screen */}
              {locked && (
                <OneUI7LockScreen
                  darkMode={darkMode}
                  onUnlock={() => setLocked(false)}
                  onQuickLaunchTicketHub={() => {
                    setLocked(false);
                    onOpenApp('tickethub');
                  }}
                />
              )}

              {/* Recents App Switcher */}
              {showRecents && !locked && (
                <div
                  onClick={() => setShowRecents(false)}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'rgba(2, 6, 23, 0.82)',
                    backdropFilter: 'blur(18px)',
                    zIndex: 55,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    padding: 20,
                    gap: 14,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#cbd5e1' }}>Recent Apps</div>
                  <div style={{ display: 'flex', gap: 12, width: '100%', overflowX: 'auto', padding: '6px 4px' }}>
                    {[
                      { id: 'tickethub', label: 'TicketHub 3D', color: '#dc2626' },
                      { id: 'wallet', label: 'Samsung Wallet', color: '#0f172a' },
                      { id: 'maps', label: 'Nairobi Maps', color: '#16a34a' },
                      { id: 'browser', label: 'Internet · Organizer', color: '#4f46e5' },
                    ].map((item) => (
                      <TapButton
                        key={item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowRecents(false);
                          onOpenApp(item.id);
                        }}
                        soundEnabled={soundEnabled}
                        rippleColor="rgba(255,255,255,0.4)"
                        style={{
                          minWidth: 130,
                          height: 190,
                          borderRadius: 20,
                          background: item.color,
                          border: '1px solid rgba(255,255,255,0.2)',
                          padding: 14,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          color: '#fff',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: 12, fontWeight: 700 }}>{item.label}</span>
                          <X size={14} opacity={0.7} />
                        </div>
                        <div style={{ fontSize: 11, opacity: 0.75 }}>Tap to resume</div>
                      </TapButton>
                    ))}
                  </div>
                  <TapButton
                    onClick={() => setShowRecents(false)}
                    soundEnabled={soundEnabled}
                    style={{
                      padding: '8px 18px',
                      borderRadius: 99,
                      border: '1px solid rgba(255,255,255,0.2)',
                      background: 'rgba(255,255,255,0.1)',
                      color: '#fff',
                      fontSize: 12,
                      fontWeight: 600,
                    }}
                  >
                    Close
                  </TapButton>
                </div>
              )}
            </div>

            {/* Nav Bar */}
            {!locked && (
              <OneUI7NavBar
                lightIcons={!isLightApp}
                onRecents={() => setShowRecents((p) => !p)}
                onHome={() => {
                  setShowRecents(false);
                  setShowQuickSettings(false);
                  onGoHome();
                }}
                onBack={() => {
                  if (showQuickSettings) setShowQuickSettings(false);
                  else if (showRecents) setShowRecents(false);
                  else onGoBack();
                }}
                soundEnabled={soundEnabled}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
