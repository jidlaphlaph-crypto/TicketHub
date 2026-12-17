// ─────────────────────────────────────────────────────────────────
//  Talanta Sports City Stadium – Curved 3D Bowl, Seat & Camera Data
// ─────────────────────────────────────────────────────────────────

export const BOWL_SPEC = {
  rxInner: 28.8,
  rzInner: 19.8,
  superExp: 3.6,
  wallHeight: 1.4,
  wallThickness: 0.48,
  exteriorOffset: 16.5,
  roofOuterOffset: 18.0,
  roofInnerOffset: 2.2,
  skylightSplitOffset: 7.4,
};

export const STAND_CONFIGS = {
  main: {
    id: 'main',
    name: 'Main VIP Stand (West)',
    shortName: 'Main VIP',
    gate: 'GATE A',
    color: '#dc2626',
    blocks: ['128', '129', '130'],
    angleCenter: Math.PI / 2,
    angleSpan: 1.08,
    isVipStand: true,
    cameraOverview: [20, 34, 56],
    cameraTarget: [0, 3, -6],
    tooltipPos: [0, 21.5, 32],
  },
  east: {
    id: 'east',
    name: 'East Stand',
    shortName: 'East Stand',
    gate: 'GATE C',
    color: '#16a34a',
    blocks: ['214', '215', '216'],
    angleCenter: (3 * Math.PI) / 2,
    angleSpan: 1.08,
    isVipStand: false,
    cameraOverview: [-20, 34, -56],
    cameraTarget: [0, 3, 6],
    tooltipPos: [0, 21.5, -32],
  },
  north: {
    id: 'north',
    name: 'North Stand',
    shortName: 'North Stand',
    gate: 'GATE B',
    color: '#0f172a',
    blocks: ['304', '305', '306'],
    angleCenter: Math.PI,
    angleSpan: 0.84,
    isVipStand: false,
    cameraOverview: [-62, 32, 18],
    cameraTarget: [6, 3, 0],
    tooltipPos: [-40, 21.5, 0],
  },
  south: {
    id: 'south',
    name: 'South Stand',
    shortName: 'South Stand',
    gate: 'GATE D',
    color: '#0284c7',
    blocks: ['401', '402', '403'],
    angleCenter: 0,
    angleSpan: 0.84,
    isVipStand: false,
    cameraOverview: [62, 32, -18],
    cameraTarget: [-6, 3, 0],
    tooltipPos: [40, 21.5, 0],
  },
};

export const ROWS_COUNT = 16;
export const SEATS_PER_ROW = 8;
export const MAX_SEATS_PER_BOOKING = 4;

export const SEAT_COLORS = {
  lower: '#16a34a', // Emerald green lower bowl
  upper: '#dc2626', // Crimson red mid & upper tiers
  sold: '#475569',
  selected: '#10b981',
};

export function seatTierColor(rowNum) {
  return rowNum <= 8 ? SEAT_COLORS.lower : SEAT_COLORS.upper;
}

export function kenyaMosaicColor(rowIndex) {
  return rowIndex < 8 ? SEAT_COLORS.lower : SEAT_COLORS.upper;
}

export function formatKES(amount) {
  return `KES ${Number(amount || 0).toLocaleString()}`;
}

export function superEllipsePoint(theta, rx, rz, p = BOWL_SPEC.superExp) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const exp = 2 / p;
  return {
    x: Math.sign(c) * Math.pow(Math.abs(c), exp) * rx,
    z: Math.sign(s) * Math.pow(Math.abs(s), exp) * rz,
  };
}

export function superEllipseNormal(theta, rx, rz, p = BOWL_SPEC.superExp) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const exp = 2 / p;
  const ac = Math.max(1e-5, Math.abs(c));
  const as = Math.max(1e-5, Math.abs(s));
  const tx = -rx * exp * Math.pow(ac, exp - 1) * s;
  const tz = rz * exp * Math.pow(as, exp - 1) * c;
  const nx = tz;
  const nz = -tx;
  const len = Math.hypot(nx, nz) || 1;
  return { nx: nx / len, nz: nz / len };
}

export function getRowProfile(rowNum) {
  if (rowNum <= 8) {
    const r = rowNum - 1;
    return {
      tier: 0,
      tierLabel: 'Lower Emerald',
      d: 0.78 + r * 0.76,
      y: 1.65 + r * 0.48,
      seatColor: SEAT_COLORS.lower,
    };
  }
  if (rowNum <= 12) {
    const r = rowNum - 9;
    return {
      tier: 1,
      tierLabel: 'Executive Mid',
      d: 9.05 + r * 0.76,
      y: 8.15 + r * 0.72,
      seatColor: SEAT_COLORS.upper,
    };
  }
  const r = rowNum - 13;
  return {
    tier: 2,
    tierLabel: 'Upper Crimson',
    d: 12.55 + r * 0.76,
    y: 11.45 + r * 0.88,
    seatColor: SEAT_COLORS.upper,
  };
}

export function getSeatTransform(standId, blockId, rowNum, seatNum) {
  const stand = STAND_CONFIGS[standId];
  if (!stand) {
    return { pos: [0, 5, 22], rotY: 0, angle: Math.PI / 2, tier: 0, seatColor: SEAT_COLORS.lower };
  }

  const blockIdx = Math.max(0, stand.blocks.indexOf(blockId));
  const blockArc = stand.angleSpan / stand.blocks.length;
  const blockCenterAngle = stand.angleCenter + (blockIdx - 1) * blockArc;
  const seatFrac = (seatNum - 1 - (SEATS_PER_ROW - 1) / 2) / SEATS_PER_ROW;
  const angle = blockCenterAngle + seatFrac * (blockArc * 0.82);

  const profile = getRowProfile(rowNum);
  const rx = BOWL_SPEC.rxInner + profile.d;
  const rz = BOWL_SPEC.rzInner + profile.d;
  const { x, z } = superEllipsePoint(angle, rx, rz);
  const { nx, nz } = superEllipseNormal(angle, rx, rz);
  const rotY = Math.atan2(nx, nz);

  return {
    pos: [x, profile.y, z],
    rotY,
    angle,
    tier: profile.tier,
    seatColor: profile.seatColor,
  };
}

export function getSeatWorldPosition(standId, blockId, rowNum, seatNum) {
  return getSeatTransform(standId, blockId, rowNum, seatNum).pos;
}

export function getBlockCameraPose(standId, blockId) {
  const stand = STAND_CONFIGS[standId];
  if (!stand) return { pos: [0, 22, 36], target: [0, 4, -8] };

  const midSeat = getSeatWorldPosition(standId, blockId, 8.5, 4.5);
  const dirToCenterX = -midSeat[0];
  const dirToCenterZ = -midSeat[2];
  const len = Math.hypot(dirToCenterX, dirToCenterZ) || 1;

  const camPos = [
    midSeat[0] + (dirToCenterX / len) * 18.5,
    midSeat[1] + 6.8,
    midSeat[2] + (dirToCenterZ / len) * 18.5,
  ];
  return { pos: camPos, target: midSeat };
}

export function getBestAvailableSeat(standId, blockId, soldSeatsSet, alreadySelected = []) {
  const isAvailable = (r, s) =>
    !soldSeatsSet.has(`${standId}-${blockId}-${r}-${s}`) &&
    !alreadySelected.some((sel) => sel.row === r && sel.seat === s);

  // If user already has seats selected, try an adjacent seat in the same row first
  if (alreadySelected.length > 0) {
    const last = alreadySelected[alreadySelected.length - 1];
    for (const delta of [1, -1, 2, -2]) {
      const s = last.seat + delta;
      if (s >= 1 && s <= SEATS_PER_ROW && isAvailable(last.row, s)) {
        return { row: last.row, seat: s };
      }
    }
  }

  const rowOrder = [8, 7, 9, 10, 6, 5, 11, 4, 12, 3, 13, 14, 2, 15, 1, 16];
  const seatOrder = [4, 5, 3, 6, 2, 7, 1, 8];

  for (const r of rowOrder) {
    for (const s of seatOrder) {
      if (isAvailable(r, s)) {
        return { row: r, seat: s };
      }
    }
  }
  return null;
}

export const OVERVIEW_CAMERA = {
  position: [0, 112, 132],
  target: [0, 4, -8],
  fov: 38,
};
