import React, { useState } from 'react';
import { Wallet, Ticket, ChevronDown, ChevronUp, Sun } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

export default function WalletApp({ savedTickets, onOpenTicketHub }) {
  const [expandedRef, setExpandedRef] = useState(savedTickets[0]?.booking_ref || null);
  const [brightQr, setBrightQr] = useState(false);

  return (
    <div
      className="phone-scroll"
      style={{
        flex: 1,
        background: '#090d16',
        color: '#f8fafc',
        padding: '14px 16px',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Wallet size={20} color="#4ade80" />
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 19, fontWeight: 800 }}>
            Samsung Wallet
          </span>
        </div>
        <span style={{ fontSize: 11, color: '#94a3b8' }}>{savedTickets.length} passes</span>
      </div>

      {savedTickets.length === 0 ? (
        <div
          style={{
            marginTop: 40,
            padding: 22,
            borderRadius: 22,
            background: 'rgba(30, 41, 59, 0.55)',
            border: '1px solid rgba(255,255,255,0.1)',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Ticket size={34} color="#4ade80" />
          <div style={{ fontSize: 15, fontWeight: 700 }}>No match passes yet</div>
          <div style={{ fontSize: 12, color: '#94a3b8', lineHeight: 1.45 }}>
            Book a 3D seat at Talanta Sports City in TicketHub and tap "Save to Samsung Wallet".
          </div>
          <button
            onClick={onOpenTicketHub}
            style={{
              marginTop: 6,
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
      ) : (
        savedTickets.map((t) => {
          const isOpen = expandedRef === t.booking_ref;
          return (
            <div
              key={t.booking_ref}
              style={{
                borderRadius: 20,
                background: 'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)',
                border: '1px solid rgba(74, 222, 128, 0.28)',
                overflow: 'hidden',
              }}
            >
              <div
                onClick={() => setExpandedRef(isOpen ? null : t.booking_ref)}
                style={{
                  padding: '14px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                }}
              >
                <div>
                  <div style={{ fontSize: 10, color: '#4ade80', fontWeight: 700 }}>
                    {t.event?.match_date || t.match_date} · {t.event?.kickoff_time || t.kickoff_time}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 800, marginTop: 2 }}>
                    {t.event?.title || t.event_title}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                    {t.gate} · Block {t.block_id} · Row {t.row_num} · Seat {t.seat_num}
                  </div>
                </div>
                {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </div>

              {isOpen && (
                <div
                  onClick={() => setBrightQr((b) => !b)}
                  style={{
                    background: '#ffffff',
                    color: '#0f172a',
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    boxShadow: brightQr ? 'inset 0 0 0 4px #4ade80, 0 0 28px #ffffff' : 'none',
                  }}
                >
                  <QRCodeSVG
                    value={JSON.stringify({
                      ref: t.booking_ref,
                      event: t.event_id,
                      block: t.block_id,
                      row: t.row_num,
                      seat: t.seat_num,
                    })}
                    size={brightQr ? 148 : 120}
                  />
                  <div style={{ fontSize: 11, fontWeight: 800 }}>{t.booking_ref}</div>
                  <div style={{ fontSize: 10, color: '#16a34a', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Sun size={11} /> {brightQr ? 'Max QR Brightness Active' : 'Tap QR to brighten for gate scan'}
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
