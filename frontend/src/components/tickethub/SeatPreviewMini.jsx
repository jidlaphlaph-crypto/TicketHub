import React from 'react';
import { Eye } from 'lucide-react';
import { getSeatWorldPosition } from './stadiumData';

export default function SeatPreviewMini({ standId, blockId, row, seat, isNight, onOpen360 }) {
  const pos = getSeatWorldPosition(standId, blockId, row, seat);
  // Compute subtle perspective shift based on seat coordinates
  const horizontalShift = Math.max(-18, Math.min(18, -(pos[0] / 35) * 16));
  const elevationFactor = Math.max(0.65, Math.min(1.25, pos[1] / 8));

  return (
    <div
      onClick={onOpen360}
      title="Tap for First-Person 360° View from your seat"
      style={{
        position: 'relative',
        width: '100%',
        height: 76,
        borderRadius: 14,
        overflow: 'hidden',
        cursor: 'pointer',
        border: '1px solid rgba(56, 189, 248, 0.35)',
        background: isNight
          ? 'linear-gradient(180deg, #020617 0%, #0f172a 55%, #14532d 100%)'
          : 'linear-gradient(180deg, #38bdf8 0%, #7dd3fc 48%, #15803d 100%)',
      }}
    >
      {/* Perspective Pitch SVG */}
      <svg
        viewBox="0 0 240 80"
        preserveAspectRatio="none"
        style={{ width: '100%', height: '100%', display: 'block' }}
      >
        {/* Opposite stand silhouette */}
        <path
          d={`M ${20 + horizontalShift} 34 L ${220 + horizontalShift} 34 L ${235 + horizontalShift} 46 L ${5 + horizontalShift} 46 Z`}
          fill={isNight ? '#1e293b' : '#475569'}
          opacity="0.85"
        />
        {/* Pitch trapezoid */}
        <polygon
          points={`${35 + horizontalShift},${48 - elevationFactor * 2} ${205 + horizontalShift},${48 - elevationFactor * 2} 240,80 0,80`}
          fill={isNight ? '#166534' : '#22c55e'}
        />
        {/* Halfway line & center circle */}
        <line
          x1={120 + horizontalShift * 0.6}
          y1={48}
          x2={120}
          y2={80}
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="1.5"
        />
        <ellipse
          cx={120 + horizontalShift * 0.3}
          cy={62}
          rx="18"
          ry="6"
          fill="none"
          stroke="rgba(255,255,255,0.75)"
          strokeWidth="1.4"
        />
        {/* Floodlight glow dots */}
        <circle cx={38 + horizontalShift} cy={22} r="3" fill="#fef08a" opacity={isNight ? 0.95 : 0.4} />
        <circle cx={202 + horizontalShift} cy={22} r="3" fill="#fef08a" opacity={isNight ? 0.95 : 0.4} />
      </svg>

      {/* Overlay badge */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(to top, rgba(2,6,23,0.72) 0%, transparent 55%)',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          padding: '6px 10px',
        }}
      >
        <span style={{ fontSize: 10, fontWeight: 600, color: '#e2e8f0' }}>
          Pitch View · Row {row}
        </span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 10,
            fontWeight: 700,
            color: '#38bdf8',
            background: 'rgba(2, 6, 23, 0.78)',
            padding: '3px 7px',
            borderRadius: 99,
          }}
        >
          <Eye size={11} /> 360° View
        </span>
      </div>
    </div>
  );
}
