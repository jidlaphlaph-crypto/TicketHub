import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Sun,
  Moon,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Check,
  Wallet,
  Calendar,
  Eye,
  RotateCcw,
  Compass,
  Smartphone,
  CreditCard,
  Crown,
  MapPin,
  CloudSun,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import StadiumScene from './StadiumScene';
import SeatPreviewMini from './SeatPreviewMini';
import {
  STAND_CONFIGS,
  ROWS_COUNT,
  SEATS_PER_ROW,
  MAX_SEATS_PER_BOOKING,
  SEAT_COLORS,
  formatKES,
  seatTierColor,
  getBestAvailableSeat,
} from './stadiumData';
import { createOrder, fetchEventSeats } from '../../api';

// ── Ripple-aware tap button (shared within TicketHubApp) ─────────
function TapBtn({ onClick, style, children, disabled, rippleColor = 'rgba(255,255,255,0.3)' }) {
  const [ripples, setRipples] = useState([]);
  const [pressed, setPressed] = useState(false);

  const addRipple = useCallback((e) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev, { id, x, y }]);
    setPressed(true);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
      setPressed(false);
    }, 580);
    onClick?.(e);
  }, [disabled, onClick]);

  return (
    <div
      onClick={addRipple}
      style={{
        position: 'relative',
        overflow: 'hidden',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.55 : 1,
        transform: pressed ? 'scale(0.96)' : 'scale(1)',
        transition: 'transform 0.13s cubic-bezier(0.34, 1.56, 0.64, 1)',
        ...style,
      }}
    >
      {children}
      {ripples.map((r) => (
        <span
          key={r.id}
          style={{
            position: 'absolute',
            left: r.x - 55,
            top: r.y - 55,
            width: 110,
            height: 110,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${rippleColor} 0%, transparent 70%)`,
            pointerEvents: 'none',
            animation: 'rippleBurst 0.55s cubic-bezier(0.16,1,0.3,1) forwards',
            zIndex: 999,
          }}
        />
      ))}
    </div>
  );
}

export default function TicketHubApp({
  events,
  onOrderComplete,
  onSaveToWallet,
  darkMode,
  isNight,
  onToggleNight,
  onGoHome,
}) {
  const [weather, setWeather] = useState({
    temp: 23,
    isCloudy: false,
    isRainy: false,
    windSpeed: 12,
    label: 'Clear Sky',
  });
  const [selectedEventIdx, setSelectedEventIdx] = useState(0);
  const [phase, setPhase] = useState('intro'); // 'intro' | 'select' | 'firstperson' | 'confirmed'
  const [step, setStep] = useState(1); // 1: Stand, 2: Block, 3: Seat
  const [selectedStand, setSelectedStand] = useState(null);
  const [selectedBlock, setSelectedBlock] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [focusedSeat, setFocusedSeat] = useState(null);
  const [showSeatGrid, setShowSeatGrid] = useState(true);
  const [isVip, setIsVip] = useState(false);
  const [soldSeats, setSoldSeats] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('mpesa'); // 'mpesa' | 'card'
  const [mpesaPhone, setMpesaPhone] = useState('0712 345 678');
  const [buyState, setBuyState] = useState('idle'); // 'idle' | 'stk' | 'processing' | 'success'
  const [confirmedOrders, setConfirmedOrders] = useState([]);
  const [activePassIdx, setActivePassIdx] = useState(0);
  const [savedToWallet, setSavedToWallet] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [resetSignal, setResetSignal] = useState(0);

  const activeEvent = events[selectedEventIdx] || events[0];

  // Live Open-Meteo Nairobi Weather Integration (with safe default fallback)
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=-1.2921&longitude=36.8219&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m',
      { signal: controller.signal }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.current) return;
        const code = Number(data.current.weather_code ?? 0);
        const cloud = Number(data.current.cloud_cover ?? 0);
        const temp = Math.round(Number(data.current.temperature_2m ?? 23));
        const windSpeed = Number(data.current.wind_speed_10m ?? 12);
        const isRainy = code >= 51;
        const isCloudy = !isRainy && (cloud >= 55 || code >= 2);
        const label = isRainy ? 'Rain Showers' : isCloudy ? 'Partly Cloudy' : 'Clear Sky';
        setWeather({ temp, isCloudy, isRainy, windSpeed, label });
      })
      .catch(() => {});
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!activeEvent) return;
    fetchEventSeats(activeEvent.id)
      .then((data) => setSoldSeats(data.soldSeats || []))
      .catch(() => {});
  }, [activeEvent?.id, events]);

  const soldSeatsSet = useMemo(() => {
    const set = new Set();
    for (const s of soldSeats || []) {
      set.add(`${s.stand_id}-${s.block_id}-${s.row_num}-${s.seat_num}`);
    }
    return set;
  }, [soldSeats]);

  if (!activeEvent) {
    return (
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
        Loading Talanta Sports City Stadium...
      </div>
    );
  }

  const standPrice =
    selectedStand && activeEvent.stand_prices
      ? activeEvent.stand_prices[selectedStand]
      : activeEvent.min_price;
  const unitPrice = standPrice + (isVip ? 2500 : 0);
  const seatCount = selectedSeats.length;
  const totalPrice = unitPrice * Math.max(1, seatCount);

  const handleChooseSeats = () => {
    setPhase('select');
    setStep(1);
    setSelectedStand(null);
    setSelectedBlock(null);
    setSelectedSeats([]);
    setFocusedSeat(null);
    setErrorMsg(null);
  };

  const handleSelectStand = (standKey) => {
    setSelectedStand(standKey);
    setSelectedBlock(null);
    setSelectedSeats([]);
    setFocusedSeat(null);
    setErrorMsg(null);
    setStep(2);
  };

  const handleSelectBlock = (blockId) => {
    setSelectedBlock(blockId);
    setSelectedSeats([]);
    setFocusedSeat(null);
    setShowSeatGrid(true);
    setErrorMsg(null);
    setStep(3);
  };

  const handleToggleSeat = (seatObj) => {
    if (!seatObj || !selectedStand || !selectedBlock) return;
    const key = `${selectedStand}-${selectedBlock}-${seatObj.row}-${seatObj.seat}`;
    if (soldSeatsSet.has(key)) return;

    setErrorMsg(null);
    setSelectedSeats((prev) => {
      const exists = prev.some((s) => s.row === seatObj.row && s.seat === seatObj.seat);
      if (exists) {
        const next = prev.filter((s) => !(s.row === seatObj.row && s.seat === seatObj.seat));
        setFocusedSeat(next[next.length - 1] || null);
        return next;
      }
      if (prev.length >= MAX_SEATS_PER_BOOKING) {
        setErrorMsg(`Maximum ${MAX_SEATS_PER_BOOKING} seats per booking. Tap a selected seat to remove it.`);
        return prev;
      }
      const next = [...prev, seatObj];
      setFocusedSeat(seatObj);
      return next;
    });
  };

  const handleBestSeat = () => {
    if (!selectedStand || !selectedBlock) return;
    if (selectedSeats.length >= MAX_SEATS_PER_BOOKING) {
      setErrorMsg(`Maximum ${MAX_SEATS_PER_BOOKING} seats already selected.`);
      return;
    }
    const best = getBestAvailableSeat(selectedStand, selectedBlock, soldSeatsSet, selectedSeats);
    if (!best) {
      setErrorMsg('No available seats left in this block.');
      return;
    }
    setErrorMsg(null);
    setSelectedSeats((prev) => [...prev, best]);
    setFocusedSeat(best);
  };

  const handleBackStep = () => {
    if (phase === 'firstperson') {
      setPhase('select');
      setStep(3);
      return;
    }
    if (phase === 'select') {
      if (step === 3) {
        setSelectedSeats([]);
        setFocusedSeat(null);
        setSelectedBlock(null);
        setErrorMsg(null);
        setStep(2);
      } else if (step === 2) {
        setSelectedStand(null);
        setErrorMsg(null);
        setStep(1);
      } else {
        setPhase('intro');
      }
      return;
    }
    if (phase === 'confirmed') {
      setPhase('intro');
      setStep(1);
      setSelectedStand(null);
      setSelectedBlock(null);
      setSelectedSeats([]);
      setFocusedSeat(null);
      setConfirmedOrders([]);
      setActivePassIdx(0);
      return;
    }
    onGoHome();
  };

  const handleBuyTicket = async () => {
    if (!selectedStand || !selectedBlock || selectedSeats.length === 0 || buyState !== 'idle') return;
    setErrorMsg(null);

    if (paymentMethod === 'mpesa') {
      setBuyState('stk');
      await new Promise((r) => setTimeout(r, 1050));
    }

    setBuyState('processing');
    const created = [];
    try {
      for (const s of selectedSeats) {
        const data = await createOrder({
          event_id: activeEvent.id,
          stand_id: selectedStand,
          block_id: selectedBlock,
          row_num: s.row,
          seat_num: s.seat,
          is_vip: isVip,
          payment_method: paymentMethod,
          mpesa_phone: paymentMethod === 'mpesa' ? mpesaPhone : '',
        });
        created.push({
          ...data.order,
          event: data.event,
          stand: data.stand,
        });
      }

      setBuyState('success');
      setConfirmedOrders(created);
      setActivePassIdx(0);
      setSavedToWallet(false);

      const refreshed = await fetchEventSeats(activeEvent.id);
      setSoldSeats(refreshed.soldSeats || []);
      onOrderComplete?.();

      setTimeout(() => {
        setPhase('confirmed');
        setBuyState('idle');
      }, 600);
    } catch (err) {
      setBuyState('idle');
      const refreshed = await fetchEventSeats(activeEvent.id).catch(() => null);
      if (refreshed?.soldSeats) setSoldSeats(refreshed.soldSeats);
      onOrderComplete?.();
      setErrorMsg(err.message || 'Could not complete purchase');
    }
  };

  const stepLabels = [
    'Step 1 of 4 · Choose a stand',
    'Step 2 of 4 · Choose a block',
    'Step 3 of 4 · Choose seats (1–4)',
    `Step 4 · Pay for ${seatCount} seat${seatCount > 1 ? 's' : ''}`,
  ];
  const currentStepIdx = seatCount > 0 ? 3 : step - 1;
  const activePass = confirmedOrders[activePassIdx] || confirmedOrders[0];
  const inspectSeat = focusedSeat || selectedSeats[selectedSeats.length - 1] || null;

  return (
    <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#020617', color: '#fff' }}>
      {/* 3D Stadium Canvas */}
      <div style={{ position: 'absolute', inset: 0 }}>
        <StadiumScene
          weather={weather}
          event={activeEvent}
          isNight={isNight}
          phase={phase === 'confirmed' ? 'intro' : phase}
          step={step}
          selectedStand={selectedStand}
          onSelectStand={handleSelectStand}
          selectedBlock={selectedBlock}
          onSelectBlock={handleSelectBlock}
          selectedSeats={selectedSeats}
          focusedSeat={focusedSeat}
          onSelectSeat={handleToggleSeat}
          soldSeats={soldSeats}
          isFirstPerson={phase === 'firstperson'}
          resetSignal={resetSignal}
        />
      </div>

      {/* Top Floating Header */}
      {phase !== 'confirmed' && (
        <div
          style={{
            position: 'absolute',
            top: 10,
            left: 12,
            right: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 20,
            pointerEvents: 'none',
          }}
        >
          <button
            onClick={handleBackStep}
            style={{
              pointerEvents: 'auto',
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'rgba(15, 23, 42, 0.72)',
              backdropFilter: 'blur(12px)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <ChevronLeft size={17} />
          </button>

          <div
            style={{
              pointerEvents: 'auto',
              padding: '5px 11px',
              borderRadius: 99,
              background: 'rgba(15, 23, 42, 0.76)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255,255,255,0.16)',
              fontSize: 11,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: '#4ade80',
                boxShadow: '0 0 8px #4ade80',
              }}
            />
            {phase === 'firstperson' && inspectSeat
              ? `Eye View · R${inspectSeat.row}·S${inspectSeat.seat}`
              : `${activeEvent.home_code} vs ${activeEvent.away_code}`}
          </div>

          <div style={{ display: 'flex', gap: 6, pointerEvents: 'auto' }}>
            {phase === 'intro' && (
              <button
                onClick={() => setResetSignal((s) => s + 1)}
                title="Reset Drone View"
                style={{
                  height: 34,
                  padding: '0 9px',
                  borderRadius: 99,
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(15, 23, 42, 0.72)',
                  backdropFilter: 'blur(12px)',
                  color: '#e2e8f0',
                  fontSize: 10,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                }}
              >
                <Compass size={13} color="#38bdf8" />
                Reset
              </button>
            )}

            <button
              onClick={onToggleNight}
              title="Toggle Nairobi Daylight / Floodlight Night"
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(15, 23, 42, 0.72)',
                backdropFilter: 'blur(12px)',
                color: isNight ? '#fde047' : '#fb923c',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {isNight ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>
      )}

      {/* PHASE 1: Wide Aerial Drone Overview + Bottom Upcoming Matches Sheet */}
      {phase === 'intro' && (
        <div
          className="fade-in-up"
          style={{
            position: 'absolute',
            left: 12,
            right: 12,
            bottom: 12,
            borderRadius: 22,
            padding: 14,
            background: darkMode ? 'rgba(15, 23, 42, 0.84)' : 'rgba(15, 23, 42, 0.80)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            zIndex: 20,
            boxShadow: '0 18px 40px rgba(0,0,0,0.45)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: '#4ade80' }}>
              Upcoming matches
            </span>
            <span style={{ fontSize: 10, color: '#cbd5e1', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <CloudSun size={11} color="#fde047" />
              {weather.temp}°C · {weather.label}
            </span>
          </div>

          {/* Match Selector Pills */}
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6 }}>
            {events.map((ev, idx) => (
              <button
                key={ev.id}
                onClick={() => setSelectedEventIdx(idx)}
                style={{
                  padding: '5px 9px',
                  borderRadius: 10,
                  border: idx === selectedEventIdx ? '1px solid #4ade80' : '1px solid rgba(255,255,255,0.12)',
                  background: idx === selectedEventIdx ? 'rgba(74, 222, 128, 0.18)' : 'rgba(255,255,255,0.06)',
                  color: '#fff',
                  fontSize: 11,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                }}
              >
                {ev.home_code} vs {ev.away_code}
              </button>
            ))}
          </div>

          <div
            style={{
              marginTop: 2,
              padding: '10px 12px',
              borderRadius: 14,
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
            }}
          >
            <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>{activeEvent.competition}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 800, marginTop: 1 }}>
              {activeEvent.home_team} vs {activeEvent.away_team}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, fontSize: 11, color: '#cbd5e1' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Calendar size={11} color="#4ade80" /> {activeEvent.match_date} · {activeEvent.kickoff_time}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
            <div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>Tickets from</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 800, color: '#fff' }}>
                {formatKES(activeEvent.min_price)}
              </div>
            </div>
            <button
              onClick={handleChooseSeats}
              style={{
                padding: '11px 18px',
                borderRadius: 14,
                border: 'none',
                background: 'linear-gradient(135deg, #16a34a 0%, #0d9488 100%)',
                color: '#fff',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 8px 20px rgba(22, 163, 74, 0.45)',
              }}
            >
              Choose seats
            </button>
          </div>
        </div>
      )}

      {/* PHASE 2: Step-by-Step Drill-Down + Precision Hybrid 2D/3D Seat Picker */}
      {phase === 'select' && (
        <>
          {/* Step 3 Legend + Floating "View from seat" Toggle */}
          {step === 3 && (
            <div
              style={{
                position: 'absolute',
                top: 50,
                left: 12,
                right: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                zIndex: 20,
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  pointerEvents: 'auto',
                  padding: '5px 10px',
                  borderRadius: 99,
                  background: 'rgba(15, 23, 42, 0.82)',
                  backdropFilter: 'blur(12px)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 9.5,
                  fontWeight: 600,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 2, background: SEAT_COLORS.lower }} /> Lower
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 2, background: SEAT_COLORS.upper }} /> Upper
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 2, background: SEAT_COLORS.sold }} /> Sold
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  <span style={{ width: 7, height: 7, borderRadius: 2, background: SEAT_COLORS.selected }} /> Picked
                </span>
              </div>

              {inspectSeat && (
                <button
                  onClick={() => setPhase('firstperson')}
                  style={{
                    pointerEvents: 'auto',
                    padding: '5px 10px',
                    borderRadius: 99,
                    border: '1px solid rgba(56, 189, 248, 0.6)',
                    background: 'rgba(2, 132, 199, 0.88)',
                    backdropFilter: 'blur(12px)',
                    color: '#fff',
                    fontSize: 10,
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    cursor: 'pointer',
                    boxShadow: '0 4px 14px rgba(14, 165, 233, 0.45)',
                  }}
                >
                  <Eye size={12} /> View from seat
                </button>
              )}
            </div>
          )}

          {/* Step 3 Bottom Frosted Hybrid 2D/3D Sheet + Checkout */}
          {step === 3 && (
            <div
              className="fade-in-up phone-scroll"
              style={{
                position: 'absolute',
                left: 10,
                right: 10,
                bottom: 58,
                maxHeight: '58%',
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                zIndex: 45,
                pointerEvents: 'auto',
                padding: '12px 12px 16px',
                borderRadius: 20,
                background: 'rgba(10, 15, 30, 0.90)',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255,255,255,0.16)',
                boxShadow: '0 18px 40px rgba(0,0,0,0.65)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                  <div style={{ fontSize: 10, color: '#4ade80', fontWeight: 700 }}>
                    {STAND_CONFIGS[selectedStand]?.shortName} · Block {selectedBlock}
                  </div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 800 }}>
                    {seatCount === 0
                      ? 'Tap 3D seat or 2D grid'
                      : `${seatCount} seat${seatCount > 1 ? 's' : ''} · ${formatKES(totalPrice)}`}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <button
                    onClick={handleBestSeat}
                    disabled={seatCount >= MAX_SEATS_PER_BOOKING}
                    style={{
                      padding: '6px 9px',
                      borderRadius: 10,
                      border: '1px solid rgba(250, 204, 21, 0.45)',
                      background: 'linear-gradient(135deg, rgba(245,158,11,0.28), rgba(234,179,8,0.16))',
                      color: '#fde047',
                      fontSize: 10.5,
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      cursor: seatCount >= MAX_SEATS_PER_BOOKING ? 'not-allowed' : 'pointer',
                      opacity: seatCount >= MAX_SEATS_PER_BOOKING ? 0.5 : 1,
                    }}
                  >
                    <Sparkles size={11} /> Best Seat
                  </button>
                  <button
                    onClick={() => setShowSeatGrid((v) => !v)}
                    title="Toggle 2D Mini Seat-Map"
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 9,
                      border: '1px solid rgba(255,255,255,0.16)',
                      background: 'rgba(255,255,255,0.08)',
                      color: '#cbd5e1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                  >
                    {showSeatGrid ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                  </button>
                </div>
              </div>

              {/* Selected Seat Chips (1–4 seats) */}
              {seatCount > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                  {selectedSeats.map((s) => {
                    const isFoc = focusedSeat && focusedSeat.row === s.row && focusedSeat.seat === s.seat;
                    return (
                      <div
                        key={`${s.row}-${s.seat}`}
                        onClick={() => setFocusedSeat(s)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '4px 8px',
                          borderRadius: 99,
                          background: isFoc ? 'rgba(16, 185, 129, 0.28)' : 'rgba(255,255,255,0.09)',
                          border: isFoc ? '1px solid #34d399' : '1px solid rgba(255,255,255,0.18)',
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#ecfdf5',
                          cursor: 'pointer',
                        }}
                      >
                        <span
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: seatTierColor(s.row),
                          }}
                        />
                        <span>R{s.row}·S{s.seat}</span>
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleSeat(s);
                          }}
                          style={{ display: 'inline-flex', opacity: 0.75 }}
                        >
                          <X size={11} />
                        </span>
                      </div>
                    );
                  })}
                  <span style={{ fontSize: 9.5, color: '#94a3b8', marginLeft: 'auto' }}>
                    {seatCount}/{MAX_SEATS_PER_BOOKING} max
                  </span>
                </div>
              )}

              {/* Hybrid 2D Tactile Row × Seat Mini-Map Strip (Two-way synced with 3D) */}
              {showSeatGrid && (
                <div
                  className="phone-scroll"
                  style={{
                    maxHeight: seatCount > 0 ? 112 : 168,
                    overflowY: 'auto',
                    padding: '6px 8px',
                    borderRadius: 12,
                    background: 'rgba(2, 6, 23, 0.72)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 3,
                  }}
                >
                  <div style={{ textAlign: 'center', fontSize: 8.5, fontWeight: 700, color: '#4ade80', letterSpacing: '0.08em', marginBottom: 2 }}>
                    ▼ PITCH SIDE (ROW 1 CLOSEST) ▼
                  </div>
                  {Array.from({ length: ROWS_COUNT }).map((_, rIdx) => {
                    const r = rIdx + 1;
                    const tierCol = seatTierColor(r);
                    return (
                      <React.Fragment key={r}>
                        {r === 9 && (
                          <div style={{ fontSize: 8, color: '#cbd5e1', textAlign: 'center', padding: '2px 0', borderTop: '1px dashed rgba(203,213,225,0.35)' }}>
                            ── VIP Balcony & Handrail ──
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ width: 22, fontSize: 9, fontWeight: 700, color: '#94a3b8', textAlign: 'right' }}>
                            R{r}
                          </span>
                          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${SEATS_PER_ROW}, 1fr)`, gap: 3 }}>
                            {Array.from({ length: SEATS_PER_ROW }).map((__, sIdx) => {
                              const s = sIdx + 1;
                              const isSold = soldSeatsSet.has(`${selectedStand}-${selectedBlock}-${r}-${s}`);
                              const isSel = selectedSeats.some((sel) => sel.row === r && sel.seat === s);
                              return (
                                <button
                                  key={s}
                                  disabled={isSold}
                                  onClick={() => handleToggleSeat({ row: r, seat: s })}
                                  title={`Row ${r}, Seat ${s}${isSold ? ' (Sold)' : ''}`}
                                  style={{
                                    height: 17,
                                    borderRadius: 4,
                                    border: isSel ? '1.5px solid #ffffff' : 'none',
                                    background: isSel ? SEAT_COLORS.selected : isSold ? SEAT_COLORS.sold : tierCol,
                                    boxShadow: isSel ? '0 0 8px #10b981' : 'none',
                                    color: '#fff',
                                    fontSize: 8,
                                    fontWeight: 800,
                                    cursor: isSold ? 'not-allowed' : 'pointer',
                                    opacity: isSold ? 0.45 : 1,
                                  }}
                                >
                                  {s}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              )}

              {errorMsg && (
                <div style={{ fontSize: 10.5, color: '#f87171', fontWeight: 600 }}>{errorMsg}</div>
              )}

              {/* Checkout controls once at least 1 seat is picked */}
              {seatCount > 0 && inspectSeat && (
                <>
                  <SeatPreviewMini
                    standId={selectedStand}
                    blockId={selectedBlock}
                    row={inspectSeat.row}
                    seat={inspectSeat.seat}
                    isNight={isNight}
                    onOpen360={() => setPhase('firstperson')}
                  />

                  {/* Payment Method Selector */}
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      onClick={() => setPaymentMethod('mpesa')}
                      style={{
                        flex: 1,
                        padding: '10px 10px', borderRadius: 11, cursor: 'pointer', position: 'relative', zIndex: 5,
                        border: paymentMethod === 'mpesa' ? '1px solid #16a34a' : '1px solid rgba(255,255,255,0.14)',
                        background: paymentMethod === 'mpesa' ? 'rgba(22, 163, 74, 0.22)' : 'rgba(255,255,255,0.05)',
                        color: '#fff',
                        fontSize: 11,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        cursor: 'pointer',
                      }}
                    >
                      <Smartphone size={13} color="#4ade80" /> M-PESA Express
                    </button>
                    <button
                      onClick={() => setPaymentMethod('card')}
                      style={{
                        flex: 1,
                        padding: '10px 10px', borderRadius: 11, cursor: 'pointer', position: 'relative', zIndex: 5,
                        border: paymentMethod === 'card' ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.14)',
                        background: paymentMethod === 'card' ? 'rgba(56, 189, 248, 0.2)' : 'rgba(255,255,255,0.05)',
                        color: '#fff',
                        fontSize: 11,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        cursor: 'pointer',
                      }}
                    >
                      <CreditCard size={13} color="#38bdf8" /> Card
                    </button>
                  </div>

                  {paymentMethod === 'mpesa' && (
                    <input
                      value={mpesaPhone}
                      onChange={(e) => setMpesaPhone(e.target.value)}
                      placeholder="07XX XXX XXX"
                      style={{
                        padding: '7px 10px',
                        borderRadius: 10,
                        border: '1px solid rgba(74, 222, 128, 0.35)',
                        background: 'rgba(2, 6, 23, 0.65)',
                        color: '#fff',
                        fontSize: 12,
                        fontWeight: 600,
                        outline: 'none',
                      }}
                    />
                  )}

                  {buyState === 'stk' && (
                    <div
                      style={{
                        padding: '7px 10px',
                        borderRadius: 10,
                        background: 'rgba(22, 163, 74, 0.25)',
                        border: '1px solid #4ade80',
                        fontSize: 11,
                        color: '#bbf7d0',
                        fontWeight: 600,
                      }}
                    >
                      M-PESA STK Push sent to {mpesaPhone} — Enter PIN to confirm...
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <TapBtn
                      onClick={() => setIsVip((v) => !v)}
                      rippleColor={isVip ? 'rgba(245,158,11,0.5)' : 'rgba(255,255,255,0.25)'}
                      style={{
                        padding: '9px 10px',
                        borderRadius: 12,
                        border: isVip ? '1px solid #f59e0b' : '1px solid rgba(255,255,255,0.18)',
                        background: isVip ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255,255,255,0.06)',
                        color: isVip ? '#fcd34d' : '#e2e8f0',
                        fontSize: 11,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Crown size={12} color={isVip ? '#fcd34d' : '#94a3b8'} />
                      {isVip ? '+ VIP ✓' : '+ VIP'}
                    </TapBtn>

                    <TapBtn
                      onClick={handleBuyTicket}
                      disabled={buyState !== 'idle'}
                      rippleColor={paymentMethod === 'mpesa' ? 'rgba(74,222,128,0.4)' : 'rgba(56,189,248,0.4)'}
                      style={{
                        flex: 1,
                        padding: '10px 12px',
                        borderRadius: 12,
                        border: 'none',
                        background:
                          buyState === 'success'
                            ? '#10b981'
                            : paymentMethod === 'mpesa'
                            ? 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)'
                            : 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)',
                        color: '#fff',
                        fontSize: 12,
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                      }}
                    >
                      {(buyState === 'processing' || buyState === 'stk') && (
                        <svg width="16" height="16" viewBox="0 0 24 24">
                          <circle
                            cx="12" cy="12" r="9"
                            fill="none" stroke="#ffffff" strokeWidth="3"
                            strokeDasharray="63" className="buy-ring-anim"
                          />
                        </svg>
                      )}
                      {buyState === 'success' && <Check size={16} strokeWidth={3} />}
                      <span>
                        {buyState === 'stk'
                          ? 'STK Push...'
                          : buyState === 'processing'
                          ? 'Confirming...'
                          : buyState === 'success'
                          ? 'Paid!'
                          : `Pay ${formatKES(totalPrice)}`}
                      </span>
                    </TapBtn>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Sticky 4-Step Progress Stepper */}
          <div
            style={{
              position: 'absolute',
              left: 12,
              right: 12,
              bottom: 12,
              padding: '9px 14px',
              borderRadius: 18,
              background: 'rgba(15, 23, 42, 0.88)',
              backdropFilter: 'blur(16px)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              zIndex: 20,
            }}
          >
            <div style={{ display: 'flex', gap: 5, marginBottom: 5 }}>
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 99,
                    background: idx <= currentStepIdx ? '#4ade80' : 'rgba(255,255,255,0.16)',
                    transition: 'background 0.25s ease',
                  }}
                />
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
              <span style={{ fontWeight: 700, color: '#f8fafc' }}>{stepLabels[currentStepIdx]}</span>
              {step === 1 && <span style={{ color: '#94a3b8', fontSize: 10 }}>Tap a stand in 3D</span>}
              {step === 2 && <span style={{ color: '#94a3b8', fontSize: 10 }}>Tap a block</span>}
              {step === 3 && seatCount === 0 && <span style={{ color: '#94a3b8', fontSize: 10 }}>Up to 4 seats</span>}
              {step === 3 && seatCount > 0 && (
                <span style={{ color: '#4ade80', fontSize: 10, fontWeight: 700 }}>{STAND_CONFIGS[selectedStand]?.gate}</span>
              )}
            </div>
          </div>
        </>
      )}

      {/* PHASE 3: First-Person "View from your seat" (+1.15m) */}
      {phase === 'firstperson' && inspectSeat && (
        <div
          style={{
            position: 'absolute',
            left: 12,
            right: 12,
            bottom: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            zIndex: 25,
          }}
        >
          <div
            style={{
              alignSelf: 'center',
              padding: '6px 12px',
              borderRadius: 99,
              background: 'rgba(15, 23, 42, 0.78)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255,255,255,0.16)',
              fontSize: 11,
              color: '#e2e8f0',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <Eye size={13} color="#4ade80" /> Drag to pan ±85° · Row {inspectSeat.row}, Seat {inspectSeat.seat}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => {
                setPhase('select');
                setStep(3);
              }}
              style={{
                flex: 1,
                padding: '12px 14px',
                borderRadius: 16,
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(15, 23, 42, 0.86)',
                backdropFilter: 'blur(14px)',
                color: '#fff',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <RotateCcw size={14} /> 3D Seat View
            </button>

            <button
              onClick={handleBuyTicket}
              disabled={buyState !== 'idle'}
              style={{
                flex: 1.3,
                padding: '12px 16px',
                borderRadius: 16,
                border: 'none',
                background:
                  buyState === 'success'
                    ? '#10b981'
                    : 'linear-gradient(135deg, #16a34a 0%, #0d9488 100%)',
                color: '#fff',
                fontSize: 13,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                boxShadow: '0 8px 24px rgba(22, 163, 74, 0.45)',
              }}
            >
              <span>{buyState === 'idle' ? `Buy (${seatCount}) · ${formatKES(totalPrice)}` : 'Processing...'}</span>
            </button>
          </div>
        </div>
      )}

      {/* PHASE 4: "You're in!" Digital QR Match Pass(es) */}
      {phase === 'confirmed' && activePass && (
        <div
          className="fade-in-up phone-scroll"
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, rgba(2,6,23,0.92) 0%, rgba(15,23,42,0.96) 100%)',
            backdropFilter: 'blur(20px)',
            zIndex: 35,
            padding: '16px 16px 20px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ textAlign: 'center', marginTop: 4 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: 'rgba(16, 185, 129, 0.2)',
                border: '2px solid #10b981',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 8,
              }}
            >
              <Check size={22} color="#10b981" strokeWidth={3} />
            </div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800 }}>
              You're in!
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              {confirmedOrders.length} pass{confirmedOrders.length > 1 ? 'es' : ''} · Paid via{' '}
              {activePass.payment_method === 'mpesa' ? 'M-PESA Express' : 'Card'}
            </div>
          </div>

          {/* Multi-pass switcher tabs when > 1 seat booked */}
          {confirmedOrders.length > 1 && (
            <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
              {confirmedOrders.map((ord, idx) => (
                <button
                  key={ord.booking_ref}
                  onClick={() => setActivePassIdx(idx)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 99,
                    border: idx === activePassIdx ? '1px solid #4ade80' : '1px solid rgba(255,255,255,0.18)',
                    background: idx === activePassIdx ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255,255,255,0.06)',
                    color: '#fff',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Pass {idx + 1} · R{ord.row_num}·S{ord.seat_num}
                </button>
              ))}
            </div>
          )}

          <div
            style={{
              borderRadius: 22,
              background: '#ffffff',
              color: '#0f172a',
              overflow: 'hidden',
              boxShadow: '0 20px 40px rgba(0,0,0,0.45)',
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #0f172a 0%, #991b1b 55%, #166534 100%)',
                color: '#fff',
                padding: '14px 16px',
              }}
            >
              <div style={{ fontSize: 10, color: '#86efac', fontWeight: 700, textTransform: 'uppercase' }}>
                {activePass.event?.competition}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: activePass.event?.home_color || '#dc2626',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 9,
                      fontWeight: 800,
                      border: '2px solid rgba(255,255,255,0.35)',
                    }}
                  >
                    {activePass.event?.home_code}
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 800 }}>{activePass.event?.home_code}</span>
                </div>

                <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.75 }}>VS</span>

                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontSize: 12, fontWeight: 800 }}>{activePass.event?.away_code}</span>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: activePass.event?.away_color || '#0284c7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 9,
                      fontWeight: 800,
                      border: '2px solid rgba(255,255,255,0.35)',
                    }}
                  >
                    {activePass.event?.away_code}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, fontSize: 10, opacity: 0.9 }}>
                <span>{activePass.event?.match_date} · {activePass.event?.kickoff_time}</span>
                <span>Talanta Stadium</span>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: 6,
                padding: '12px 14px',
                borderBottom: '1.5px dashed #cbd5e1',
                textAlign: 'center',
              }}
            >
              {[
                { label: 'GATE', val: activePass.gate.replace('GATE ', '') },
                { label: 'BLOCK', val: activePass.block_id },
                { label: 'ROW', val: activePass.row_num },
                { label: 'SEAT', val: activePass.seat_num },
              ].map((cell) => (
                <div key={cell.label} style={{ background: '#f8fafc', padding: '6px 4px', borderRadius: 10 }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: '#64748b' }}>{cell.label}</div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                    {cell.val}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <QRCodeSVG
                value={JSON.stringify({
                  ref: activePass.booking_ref,
                  event: activePass.event_id,
                  stand: activePass.stand_id,
                  block: activePass.block_id,
                  row: activePass.row_num,
                  seat: activePass.seat_num,
                })}
                size={124}
                level="M"
              />
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', color: '#334155' }}>
                {activePass.booking_ref}
              </div>
              <div style={{ fontSize: 10, color: '#64748b', textAlign: 'center' }}>
                Gates open 90 mins before kickoff · Ngong Rd Gate {activePass.gate.replace('GATE ', '')}
              </div>
            </div>
          </div>

          <button
            onClick={() => {
              setSavedToWallet(true);
              confirmedOrders.forEach((ord) => onSaveToWallet?.(ord));
            }}
            style={{
              width: '100%',
              padding: '12px 16px',
              borderRadius: 16,
              border: 'none',
              background: savedToWallet ? '#10b981' : '#0f172a',
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            <Wallet size={16} />
            {savedToWallet
              ? `Saved ${confirmedOrders.length > 1 ? `${confirmedOrders.length} Passes ` : ''}to S25 Ultra Wallet ✓`
              : `Save ${confirmedOrders.length > 1 ? `All ${confirmedOrders.length} Passes ` : ''}to Samsung Wallet`}
          </button>

          <button
            onClick={handleBackStep}
            style={{
              width: '100%',
              padding: '10px',
              borderRadius: 14,
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'transparent',
              color: '#cbd5e1',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Back to Upcoming Matches
          </button>
        </div>
      )}
    </div>
  );
}


