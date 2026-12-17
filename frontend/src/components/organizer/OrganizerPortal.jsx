import React, { useEffect, useState } from 'react';
import { ShieldCheck, Plus, DollarSign, ArrowLeft, Ticket } from 'lucide-react';
import { createOrganizerEvent, fetchOrders, updateStandPricing } from '../../api';
import { STAND_CONFIGS } from '../tickethub/stadiumData';

export default function OrganizerPortal({ events, onRefresh, compact = false, onBackToSimulator }) {
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState('organizer@tickethub.tj');
  const [password, setPassword] = useState('tickethub2026');
  const [orders, setOrders] = useState([]);

  const [homeTeam, setHomeTeam] = useState('');
  const [awayTeam, setAwayTeam] = useState('');
  const [matchDate, setMatchDate] = useState('Fri, 25 Dec 2026');
  const [kickoffTime, setKickoffTime] = useState('19:30');
  const [basePrice, setBasePrice] = useState(25);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    if (loggedIn) {
      fetchOrders()
        .then((d) => setOrders(d.orders || []))
        .catch(() => {});
    }
  }, [loggedIn, events]);

  const handleLogin = (e) => {
    e.preventDefault();
    if (username && password) setLoggedIn(true);
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    if (!homeTeam || !awayTeam) return;
    try {
      await createOrganizerEvent({
        home_team: homeTeam,
        away_team: awayTeam,
        match_date: matchDate,
        kickoff_time: kickoffTime,
        base_price: Number(basePrice),
      });
      setHomeTeam('');
      setAwayTeam('');
      setStatusMsg('Match created & synced to 3D Stadium!');
      onRefresh?.();
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handlePriceChange = async (eventId, standId, newPrice) => {
    try {
      await updateStandPricing(eventId, standId, Number(newPrice));
      setStatusMsg('Stand pricing updated live!');
      onRefresh?.();
      setTimeout(() => setStatusMsg(''), 2500);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  if (!loggedIn) {
    return (
      <div
        style={{
          minHeight: '100%',
          background: '#090d16',
          color: '#f8fafc',
          padding: compact ? 18 : 40,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: 380,
            background: '#111827',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 22,
            padding: 22,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <ShieldCheck size={24} color="#38bdf8" />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800 }}>
                Organizer Portal
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>Live 3D Stadium & Pricing Control</div>
            </div>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Organizer Email"
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.15)',
                background: '#0f172a',
                color: '#fff',
                fontSize: 12,
              }}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.15)',
                background: '#0f172a',
                color: '#fff',
                fontSize: 12,
              }}
            />
            <button
              type="submit"
              style={{
                padding: '11px',
                borderRadius: 12,
                border: 'none',
                background: 'linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)',
                color: '#fff',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Sign In to Organizer
            </button>
          </form>

          {!compact && onBackToSimulator && (
            <button
              onClick={onBackToSimulator}
              style={{
                marginTop: 12,
                width: '100%',
                padding: '9px',
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.15)',
                background: 'transparent',
                color: '#cbd5e1',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              ← Back to Galaxy S25 Ultra
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100%',
        background: '#090d16',
        color: '#f8fafc',
        padding: compact ? 14 : '28px 32px',
        overflowY: 'auto',
      }}
    >
      <div style={{ maxWidth: 960, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={22} color="#38bdf8" />
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: compact ? 17 : 22, fontWeight: 800 }}>
                TicketHub Organizer
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>Changes sync live to S25 Ultra 3D Stadium</div>
            </div>
          </div>

          {!compact && onBackToSimulator && (
            <button
              onClick={onBackToSimulator}
              style={{
                padding: '8px 14px',
                borderRadius: 12,
                border: '1px solid rgba(255,255,255,0.2)',
                background: '#1e293b',
                color: '#fff',
                fontSize: 12,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <ArrowLeft size={14} /> Back to S25 Ultra Simulator
            </button>
          )}
        </div>

        {statusMsg && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(16, 185, 129, 0.18)',
              border: '1px solid #10b981',
              color: '#6ee7b7',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {statusMsg}
          </div>
        )}

        {/* Create New Match Event */}
        <form
          onSubmit={handleCreateEvent}
          style={{
            background: '#111827',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 18,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Plus size={15} color="#38bdf8" /> Create New Match Event
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr 1fr 1fr', gap: 8 }}>
            <input
              value={homeTeam}
              onChange={(e) => setHomeTeam(e.target.value)}
              placeholder="Home Team (e.g. Tajikistan)"
              style={{ padding: 9, borderRadius: 10, border: '1px solid #334155', background: '#0f172a', color: '#fff', fontSize: 12 }}
            />
            <input
              value={awayTeam}
              onChange={(e) => setAwayTeam(e.target.value)}
              placeholder="Away Team (e.g. Iran)"
              style={{ padding: 9, borderRadius: 10, border: '1px solid #334155', background: '#0f172a', color: '#fff', fontSize: 12 }}
            />
            <input
              type="number"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              placeholder="Base Price (KES)"
              style={{ padding: 9, borderRadius: 10, border: '1px solid #334155', background: '#0f172a', color: '#fff', fontSize: 12 }}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <input
              value={matchDate}
              onChange={(e) => setMatchDate(e.target.value)}
              placeholder="Match Date"
              style={{ padding: 9, borderRadius: 10, border: '1px solid #334155', background: '#0f172a', color: '#fff', fontSize: 12 }}
            />
            <input
              value={kickoffTime}
              onChange={(e) => setKickoffTime(e.target.value)}
              placeholder="Kickoff Time"
              style={{ padding: 9, borderRadius: 10, border: '1px solid #334155', background: '#0f172a', color: '#fff', fontSize: 12 }}
            />
          </div>
          <button
            type="submit"
            style={{
              padding: '10px',
              borderRadius: 12,
              border: 'none',
              background: '#2563eb',
              color: '#fff',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Publish Match to 3D Stadium
          </button>
        </form>

        {/* Live Stand Pricing Editor */}
        <div
          style={{
            background: '#111827',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 18,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
            <DollarSign size={15} color="#10b981" /> Live Stand Pricing
          </div>

          {events.map((ev) => (
            <div key={ev.id} style={{ padding: 10, borderRadius: 12, background: '#0f172a', border: '1px solid #1e293b' }}>
              <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>
                {ev.title} <span style={{ color: '#94a3b8', fontWeight: 500 }}>({ev.sold_count} sold)</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr 1fr' : 'repeat(4, 1fr)', gap: 8 }}>
                {Object.values(STAND_CONFIGS).map((st) => (
                  <div key={st.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>{st.shortName}</span>
                    <input
                      type="number"
                      defaultValue={ev.stand_prices?.[st.id] ?? 25}
                      onBlur={(e) => handlePriceChange(ev.id, st.id, e.target.value)}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 8,
                        border: '1px solid #334155',
                        background: '#1e293b',
                        color: '#fff',
                        fontSize: 12,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Recent Orders */}
        <div
          style={{
            background: '#111827',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 18,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Ticket size={15} color="#38bdf8" /> Recent Ticket Orders ({orders.length})
          </div>
          {orders.slice(0, 8).map((o) => (
            <div
              key={o.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '8px 10px',
                borderRadius: 10,
                background: '#0f172a',
                fontSize: 11,
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{o.event_title}</div>
                <div style={{ color: '#94a3b8' }}>
                  {o.booking_ref} · Block {o.block_id}, Row {o.row_num}, Seat {o.seat_num}
                </div>
              </div>
              <div style={{ fontWeight: 800, color: '#10b981' }}>KES {Number(o.total_price).toLocaleString()}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
