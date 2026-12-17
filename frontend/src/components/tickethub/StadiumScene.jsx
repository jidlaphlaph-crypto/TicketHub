/**
 * StadiumScene.jsx – Talanta Sports City Stadium (Nairobi)
 *
 * Upgraded architecture & precision seat-picking:
 *  • Continuous curved 360° super-ellipse 3-tier seating bowl (zero corner collisions)
 *  • Pitch-side 1.4m white retaining wall with recessed tunnels (no athletics track)
 *  • Lower Tier emerald green (#16a34a) + Mid/Upper Tier crimson red (#dc2626) InstancedMesh bucket seats
 *  • White concrete balcony fascia bands, double-rail brushed silver handrails & smoked-glass VIP skyboxes
 *  • White steel space-frame roof trusses, translucent polycarbonate inner skylight, PA speakers & corner scoreboards
 *  • Procedural mowed grass pitch texture, 3D goal nets, LED ribbon boards & fluttering corner flags
 *  • Precision 3D seat raycasting colliders, hover pill, pulsing emerald beacons & +1.15m first-person view
 *  • Wind-animated Acacia/Jacaranda trees, grass tufts, drifting clouds & Ngong Road traffic
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, Stars, ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import {
  BOWL_SPEC,
  STAND_CONFIGS,
  ROWS_COUNT,
  SEATS_PER_ROW,
  SEAT_COLORS,
  formatKES,
  superEllipsePoint,
  superEllipseNormal,
  getRowProfile,
  getSeatTransform,
  getSeatWorldPosition,
  getBlockCameraPose,
  seatTierColor,
  OVERVIEW_CAMERA,
} from './stadiumData';

// ─── Geometry Sweep Builder (continuous curved bowl, fascia, roof) ───────────
function buildProfileSweepGeometry(profile, segs = 128, angleStart = 0, angleEnd = Math.PI * 2, closed = true) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const pLen = profile.length;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const theta = angleStart + u * (angleEnd - angleStart);
    for (let j = 0; j < pLen; j++) {
      const pt = profile[j];
      const d = typeof pt.d === 'function' ? pt.d(theta) : pt.d;
      const y = typeof pt.y === 'function' ? pt.y(theta) : pt.y;
      const rx = BOWL_SPEC.rxInner + d;
      const rz = BOWL_SPEC.rzInner + d;
      const { x, z } = superEllipsePoint(theta, rx, rz);
      positions.push(x, y, z);
      uvs.push(u * 8, j / Math.max(1, pLen - 1));
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < pLen - 1; j++) {
      const a = i * pLen + j;
      const b = (i + 1) * pLen + j;
      const c = (i + 1) * pLen + (j + 1);
      const dIdx = i * pLen + (j + 1);
      indices.push(a, b, dIdx, b, c, dIdx);
    }
    if (closed && pLen > 2) {
      const a = i * pLen + (pLen - 1);
      const b = (i + 1) * pLen + (pLen - 1);
      const c = (i + 1) * pLen;
      const dIdx = i * pLen;
      indices.push(a, b, dIdx, b, c, dIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSuperEllipseTube(dOffset, yFunc, segs = 128, radius = 0.05) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const { x, z } = superEllipsePoint(theta, BOWL_SPEC.rxInner + dOffset, BOWL_SPEC.rzInner + dOffset);
    const y = typeof yFunc === 'function' ? yFunc(theta) : yFunc;
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  return new THREE.TubeGeometry(curve, segs, radius, 8, true);
}

// ─── Procedural Canvas Textures ──────────────────────────────────────────────
function createPitchTexture(isNight) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Alternating mowed emerald/lime turf stripes
  const stripeCount = 16;
  const stripeW = canvas.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = isNight
      ? i % 2 === 0 ? '#14532d' : '#166534'
      : i % 2 === 0 ? '#16a34a' : '#22c55e';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
  }

  // Subtle natural grass micro-grain
  for (let i = 0; i < 6500; i++) {
    const gx = (i * 73) % canvas.width;
    const gy = (i * 197) % canvas.height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Crisp white pitch markings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = 4;

  const padX = 24;
  const padY = 20;
  const fw = canvas.width - padX * 2;
  const fh = canvas.height - padY * 2;

  // Outer perimeter
  ctx.strokeRect(padX, padY, fw, fh);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, padY);
  ctx.lineTo(canvas.width / 2, padY + fh);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 66, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas & 6-yard boxes (left & right)
  const boxW = 136;
  const boxH = 264;
  const sixW = 48;
  const sixH = 128;
  const cy = canvas.height / 2;

  // Left
  ctx.strokeRect(padX, cy - boxH / 2, boxW, boxH);
  ctx.strokeRect(padX, cy - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + 94, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + 94, cy, 62, -0.68, 0.68);
  ctx.stroke();

  // Right
  ctx.strokeRect(padX + fw - boxW, cy - boxH / 2, boxW, boxH);
  ctx.strokeRect(padX + fw - sixW, cy - sixH / 2, sixW, sixH);
  ctx.beginPath();
  ctx.arc(padX + fw - 94, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(padX + fw - 94, cy, 62, Math.PI - 0.68, Math.PI + 0.68);
  ctx.stroke();

  // Corner arcs
  const cr = 14;
  [
    [padX, padY, 0, Math.PI / 2],
    [padX + fw, padY, Math.PI / 2, Math.PI],
    [padX + fw, padY + fh, Math.PI, Math.PI * 1.5],
    [padX, padY + fh, Math.PI * 1.5, Math.PI * 2],
  ].forEach(([cx, ccy, sA, eA]) => {
    ctx.beginPath();
    ctx.arc(cx, ccy, cr, sA, eA);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createLedRibbonTexture(text, bgColor, accentColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle accent border bars
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, canvas.width, 8);
  ctx.fillRect(0, canvas.height - 8, canvas.width, 8);

  ctx.font = '900 44px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  const repeated = `${text}   •   ${text}   •   ${text}`;
  ctx.fillText(repeated, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScoreboardTexture(homeCode, awayCode) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 180);

  ctx.fillStyle = '#4ade80';
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TALANTA SPORTS CITY · NAIROBI', 256, 44);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px Inter, system-ui, sans-serif';
  ctx.fillText(`${homeCode || 'KEN'}  0 - 0  ${awayCode || 'TAN'}`, 256, 122);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  ctx.fillText('AFCON 2027 · LIVE STADIUM FEED', 256, 164);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ─── Camera Controller ───────────────────────────────────────────────────────
function CameraController({
  phase,
  step,
  selectedStand,
  selectedBlock,
  focusedSeat,
  isFirstPerson,
  resetSignal,
}) {
  const { camera } = useThree();
  const controlsRef = useRef();
  const [userDragging, setUserDragging] = useState(false);
  const targetPos = useRef(new THREE.Vector3(...OVERVIEW_CAMERA.position));
  const targetLook = useRef(new THREE.Vector3(...OVERVIEW_CAMERA.target));

  useEffect(() => {
    camera.fov = OVERVIEW_CAMERA.fov;
    camera.updateProjectionMatrix();
    if (phase === 'intro') {
      camera.position.set(...OVERVIEW_CAMERA.position);
      if (controlsRef.current) {
        controlsRef.current.target.set(...OVERVIEW_CAMERA.target);
        controlsRef.current.update();
      }
      setUserDragging(false);
    }
  }, [resetSignal, phase, camera]);

  const fpAzimuthBounds = useMemo(() => {
    if (!isFirstPerson || !selectedStand || !selectedBlock || !focusedSeat) {
      return { minAz: -Infinity, maxAz: Infinity };
    }
    const seatPos = getSeatWorldPosition(selectedStand, selectedBlock, focusedSeat.row, focusedSeat.seat);
    const baseAzimuth = Math.atan2(seatPos[0], seatPos[2]);
    const clampRad = (85 * Math.PI) / 180;
    return { minAz: baseAzimuth - clampRad, maxAz: baseAzimuth + clampRad };
  }, [isFirstPerson, selectedStand, selectedBlock, focusedSeat]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    if (phase === 'intro') {
      targetPos.current.set(...OVERVIEW_CAMERA.position);
      targetLook.current.set(...OVERVIEW_CAMERA.target);
      if (!userDragging) camera.position.lerp(targetPos.current, dt * 1.8);
      if (controlsRef.current) {
        controlsRef.current.target.lerp(targetLook.current, dt * 2.4);
        controlsRef.current.update();
      }
      return;
    }

    // First-person eye-level seat view (+1.15m above seat pan, zero clipping)
    if (isFirstPerson && selectedStand && selectedBlock && focusedSeat) {
      const seatPos = getSeatWorldPosition(selectedStand, selectedBlock, focusedSeat.row, focusedSeat.seat);
      const eyePos = new THREE.Vector3(seatPos[0], seatPos[1] + 1.15, seatPos[2]);
      camera.position.lerp(eyePos, dt * 4.5);
      if (controlsRef.current) {
        const toPitch = new THREE.Vector3(-seatPos[0], 1.2 - eyePos.y, -seatPos[2]).normalize();
        const lookPt = eyePos.clone().add(toPitch.multiplyScalar(0.38));
        controlsRef.current.target.lerp(lookPt, dt * 6);
        controlsRef.current.update();
      }
      return;
    }

    if (step === 1) {
      if (selectedStand && STAND_CONFIGS[selectedStand]) {
        const s = STAND_CONFIGS[selectedStand];
        targetPos.current.set(...s.cameraOverview);
        targetLook.current.set(...s.cameraTarget);
      } else {
        targetPos.current.set(36, 70, 94);
        targetLook.current.set(0, 4, 0);
      }
    } else if (step === 2 && selectedStand) {
      const s = STAND_CONFIGS[selectedStand];
      targetPos.current.set(...s.cameraOverview);
      targetLook.current.set(...s.cameraTarget);
    } else if (step === 3 && selectedStand && selectedBlock) {
      if (focusedSeat) {
        const seatPos = getSeatWorldPosition(selectedStand, selectedBlock, focusedSeat.row, focusedSeat.seat);
        const dir = new THREE.Vector3(-seatPos[0], 0, -seatPos[2]).normalize();
        targetPos.current.set(seatPos[0] + dir.x * 9.5, seatPos[1] + 4.2, seatPos[2] + dir.z * 9.5);
        targetLook.current.set(seatPos[0], seatPos[1] + 0.35, seatPos[2]);
      } else {
        const pose = getBlockCameraPose(selectedStand, selectedBlock);
        targetPos.current.set(...pose.pos);
        targetLook.current.set(...pose.target);
      }
    }

    camera.position.lerp(targetPos.current, dt * 3.0);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(targetLook.current, dt * 3.4);
      controlsRef.current.update();
    }
  });

  const minPolarFP = Math.PI / 2 - (38 * Math.PI) / 180;
  const maxPolarFP = Math.PI / 2 + (24 * Math.PI) / 180;

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      enableDamping
      dampingFactor={0.05}
      autoRotate={phase === 'intro' && !userDragging}
      autoRotateSpeed={0.36}
      onStart={() => setUserDragging(true)}
      enableZoom={!isFirstPerson}
      minDistance={isFirstPerson ? 0.1 : 6}
      maxDistance={isFirstPerson ? 0.6 : 210}
      minPolarAngle={isFirstPerson ? minPolarFP : 0.15}
      maxPolarAngle={isFirstPerson ? maxPolarFP : Math.PI * 0.46}
      minAzimuthAngle={isFirstPerson ? fpAzimuthBounds.minAz : -Infinity}
      maxAzimuthAngle={isFirstPerson ? fpAzimuthBounds.maxAz : Infinity}
      rotateSpeed={isFirstPerson ? -0.45 : 0.65}
    />
  );
}

// ─── Continuous 360° Curved Seating Bowl, Balconies, Handrails & VIP Suites ───
function CurvedBowlStructure({ isNight }) {
  const {
    retainingWallGeo,
    lowerRiserGeo,
    midFasciaGeo,
    midRiserGeo,
    upperFasciaGeo,
    upperRiserGeo,
    railLower1,
    railLower2,
    railUpper1,
    railUpper2,
    stanchions,
    aisleSteps,
    tunnels,
    vipSuites,
  } = useMemo(() => {
    // 1. Pitch-side 1.4m white retaining wall
    const rWall = buildProfileSweepGeometry([
      { d: 0.0, y: 0.0 },
      { d: 0.0, y: BOWL_SPEC.wallHeight },
      { d: BOWL_SPEC.wallThickness, y: BOWL_SPEC.wallHeight },
      { d: BOWL_SPEC.wallThickness, y: 0.0 },
    ], 128);

    // 2. Lower tier concrete riser steps (rows 1..8)
    const lowerProfile = [{ d: 0.45, y: 0.0 }, { d: 0.45, y: 1.48 }];
    for (let r = 1; r <= 8; r++) {
      const p = getRowProfile(r);
      lowerProfile.push({ d: p.d - 0.36, y: p.y - 0.08 });
      lowerProfile.push({ d: p.d + 0.40, y: p.y - 0.08 });
    }
    lowerProfile.push({ d: 6.7, y: 5.05 }, { d: 6.7, y: 0.0 });
    const lRiser = buildProfileSweepGeometry(lowerProfile, 128, 0, Math.PI * 2, false);

    // 3. Lower-to-Mid white concrete balcony fascia band + VIP overhang ceiling
    const mFascia = buildProfileSweepGeometry([
      { d: 6.45, y: 5.0 },
      { d: 6.45, y: 6.55 },
      { d: 8.95, y: 6.55 },
      { d: 8.95, y: 8.05 },
      { d: 7.25, y: 8.05 },
      { d: 7.25, y: 7.90 },
      { d: 8.55, y: 7.90 },
      { d: 8.55, y: 6.2 },
      { d: 6.85, y: 6.2 },
      { d: 6.85, y: 5.0 },
    ], 128, 0, Math.PI * 2, false);

    // 4. Mid tier concrete riser steps (rows 9..12)
    const midProfile = [{ d: 8.65, y: 7.95 }];
    for (let r = 9; r <= 12; r++) {
      const p = getRowProfile(r);
      midProfile.push({ d: p.d - 0.36, y: p.y - 0.08 });
      midProfile.push({ d: p.d + 0.40, y: p.y - 0.08 });
    }
    midProfile.push({ d: 11.95, y: 10.35 });
    const mRiser = buildProfileSweepGeometry(midProfile, 128, 0, Math.PI * 2, false);

    // 5. Mid-to-Upper white concrete balcony fascia band
    const uFascia = buildProfileSweepGeometry([
      { d: 11.85, y: 10.1 },
      { d: 11.85, y: 11.15 },
      { d: 12.25, y: 11.15 },
      { d: 12.25, y: 10.1 },
    ], 128);

    // 6. Upper tier concrete riser steps (rows 13..16) + back collar
    const upperProfile = [{ d: 12.15, y: 11.1 }];
    for (let r = 13; r <= 16; r++) {
      const p = getRowProfile(r);
      upperProfile.push({ d: p.d - 0.36, y: p.y - 0.08 });
      upperProfile.push({ d: p.d + 0.40, y: p.y - 0.08 });
    }
    upperProfile.push({ d: 15.65, y: 14.35 }, { d: 15.65, y: 15.3 }, { d: 16.05, y: 15.3 }, { d: 16.05, y: 0.0 });
    const uRiser = buildProfileSweepGeometry(upperProfile, 128, 0, Math.PI * 2, false);

    // 7. Double-rail brushed silver tubular handrails
    const rl1 = buildSuperEllipseTube(6.55, 6.78, 128, 0.045);
    const rl2 = buildSuperEllipseTube(6.55, 7.06, 128, 0.045);
    const ru1 = buildSuperEllipseTube(11.98, 11.38, 128, 0.045);
    const ru2 = buildSuperEllipseTube(11.98, 11.66, 128, 0.045);

    // Stanchion posts for handrails
    const stList = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const pLow = superEllipsePoint(a, BOWL_SPEC.rxInner + 6.55, BOWL_SPEC.rzInner + 6.55);
      stList.push({ x: pLow.x, y: 6.82, z: pLow.z, h: 0.56 });
      const pUp = superEllipsePoint(a, BOWL_SPEC.rxInner + 11.98, BOWL_SPEC.rzInner + 11.98);
      stList.push({ x: pUp.x, y: 11.42, z: pUp.z, h: 0.56 });
    }

    // 8. Concrete stair aisles with yellow step markers at block boundaries & corners
    const aisleAngles = [];
    Object.values(STAND_CONFIGS).forEach((st) => {
      const bArc = st.angleSpan / st.blocks.length;
      for (let b = 0; b <= st.blocks.length; b++) {
        aisleAngles.push(st.angleCenter - st.angleSpan / 2 + b * bArc);
      }
    });
    // Add 4 mid-corner aisles
    [Math.PI * 0.23, Math.PI * 0.77, Math.PI * 1.23, Math.PI * 1.77].forEach((a) => aisleAngles.push(a));

    const steps = [];
    aisleAngles.forEach((a) => {
      for (let r = 1; r <= ROWS_COUNT; r++) {
        const prof = getRowProfile(r);
        const rx = BOWL_SPEC.rxInner + prof.d;
        const rz = BOWL_SPEC.rzInner + prof.d;
        const { x, z } = superEllipsePoint(a, rx, rz);
        const { nx, nz } = superEllipseNormal(a, rx, rz);
        steps.push({ x, y: prof.y - 0.04, z, rotY: Math.atan2(nx, nz) });
      }
    });

    // 9. Recessed pitch access tunnels (4 diagonal entrances inside retaining wall)
    const tunAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    const tunList = tunAngles.map((a) => {
      const rx = BOWL_SPEC.rxInner + 0.16;
      const rz = BOWL_SPEC.rzInner + 0.16;
      const { x, z } = superEllipsePoint(a, rx, rz);
      const { nx, nz } = superEllipseNormal(a, rx, rz);
      return { pos: [x, 0.65, z], rotY: Math.atan2(nx, nz) };
    });

    // 10. Dark smoked-glass VIP Skybox Suites along Main VIP & East executive concourse
    const vipList = [];
    ['main', 'east'].forEach((sid) => {
      const st = STAND_CONFIGS[sid];
      const count = 9;
      for (let i = 0; i < count; i++) {
        const frac = (i - (count - 1) / 2) / count;
        const a = st.angleCenter + frac * (st.angleSpan * 0.92);
        const rx = BOWL_SPEC.rxInner + 7.75;
        const rz = BOWL_SPEC.rzInner + 7.75;
        const { x, z } = superEllipsePoint(a, rx, rz);
        const { nx, nz } = superEllipseNormal(a, rx, rz);
        vipList.push({ pos: [x, 7.25, z], rotY: Math.atan2(nx, nz), width: 3.6 });
      }
    });

    return {
      retainingWallGeo: rWall,
      lowerRiserGeo: lRiser,
      midFasciaGeo: mFascia,
      midRiserGeo: mRiser,
      upperFasciaGeo: uFascia,
      upperRiserGeo: uRiser,
      railLower1: rl1,
      railLower2: rl2,
      railUpper1: ru1,
      railUpper2: ru2,
      stanchions: stList,
      aisleSteps: steps,
      tunnels: tunList,
      vipSuites: vipList,
    };
  }, []);

  const stepRef = useRef();
  const stanchionRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (stepRef.current) {
      aisleSteps.forEach((st, i) => {
        dummy.position.set(st.x, st.y, st.z);
        dummy.rotation.set(0, st.rotY, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        stepRef.current.setMatrixAt(i, dummy.matrix);
      });
      stepRef.current.instanceMatrix.needsUpdate = true;
    }
    if (stanchionRef.current) {
      stanchions.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        stanchionRef.current.setMatrixAt(i, dummy.matrix);
      });
      stanchionRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [aisleSteps, stanchions, dummy]);

  const concreteColor = isNight ? '#1e293b' : '#cbd5e1';
  const fasciaColor = isNight ? '#334155' : '#f8fafc';

  return (
    <group>
      {/* 1.4m Pitch-side white retaining wall */}
      <mesh geometry={retainingWallGeo} castShadow receiveShadow>
        <meshStandardMaterial color={isNight ? '#475569' : '#f8fafc'} roughness={0.55} side={THREE.DoubleSide} />
      </mesh>

      {/* Recessed access tunnels */}
      {tunnels.map((t, idx) => (
        <group key={`tun-${idx}`} position={t.pos} rotation={[0, t.rotY, 0]}>
          <mesh>
            <boxGeometry args={[2.2, 1.25, 0.56]} />
            <meshStandardMaterial color="#090d16" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.68, 0]}>
            <boxGeometry args={[2.5, 0.14, 0.62]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Concrete bowl risers */}
      <mesh geometry={lowerRiserGeo} receiveShadow>
        <meshStandardMaterial color={concreteColor} roughness={0.82} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={midRiserGeo} receiveShadow>
        <meshStandardMaterial color={concreteColor} roughness={0.82} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={upperRiserGeo} receiveShadow>
        <meshStandardMaterial color={concreteColor} roughness={0.82} side={THREE.DoubleSide} />
      </mesh>

      {/* Sleek white balcony fascia bands */}
      <mesh geometry={midFasciaGeo} castShadow receiveShadow>
        <meshStandardMaterial color={fasciaColor} roughness={0.35} metalness={0.12} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={upperFasciaGeo} castShadow receiveShadow>
        <meshStandardMaterial color={fasciaColor} roughness={0.35} metalness={0.12} side={THREE.DoubleSide} />
      </mesh>

      {/* Double-rail brushed silver tubular handrails */}
      {[railLower1, railLower2, railUpper1, railUpper2].map((geo, i) => (
        <mesh key={`rail-${i}`} geometry={geo}>
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.18} />
        </mesh>
      ))}
      <instancedMesh ref={stanchionRef} args={[null, null, stanchions.length]}>
        <cylinderGeometry args={[0.032, 0.032, 0.56, 6]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
      </instancedMesh>

      {/* Yellow-lit stair aisle step markers */}
      <instancedMesh ref={stepRef} args={[null, null, aisleSteps.length]}>
        <boxGeometry args={[0.42, 0.07, 0.62]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#f59e0b"
          emissiveIntensity={isNight ? 0.95 : 0.25}
          roughness={0.4}
        />
      </instancedMesh>

      {/* Smoked-glass VIP Skybox Suites tucked cleanly beneath Mid-Tier overhang */}
      {vipSuites.map((v, idx) => (
        <group key={`vip-${idx}`} position={v.pos} rotation={[0, v.rotY, 0]}>
          {/* Dark smoked glass front */}
          <mesh position={[0, 0, -0.45]}>
            <boxGeometry args={[v.width, 1.45, 0.08]} />
            <meshPhysicalMaterial
              color="#0f172a"
              transparent
              opacity={0.62}
              roughness={0.08}
              metalness={0.65}
            />
          </mesh>
          {/* Warm lounge glow inside */}
          <mesh position={[0, 0, 0.15]}>
            <boxGeometry args={[v.width - 0.25, 1.32, 0.95]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#f59e0b"
              emissiveIntensity={isNight ? 0.65 : 0.22}
              roughness={0.5}
            />
          </mesh>
          {/* Vertical aluminum mullion */}
          <mesh position={[v.width * 0.48, 0, -0.45]}>
            <boxGeometry args={[0.1, 1.5, 0.12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ─── InstancedMesh 360° Bucket Seats (Emerald Green Lower + Crimson Red Upper) ─
function BowlInstancedSeats({ phase, step, selectedStand, selectedBlock }) {
  const seats = useMemo(() => {
    const arr = [];
    const skipActiveBlock = phase === 'select' && step >= 3 && selectedStand && selectedBlock;

    // 1. All 4 stands (12 blocks * 8 seats * 16 rows)
    Object.values(STAND_CONFIGS).forEach((stand) => {
      stand.blocks.forEach((blockId) => {
        if (skipActiveBlock && stand.id === selectedStand && blockId === selectedBlock) return;
        for (let r = 1; r <= ROWS_COUNT; r++) {
          for (let s = 1; s <= SEATS_PER_ROW; s++) {
            const tf = getSeatTransform(stand.id, blockId, r, s);
            arr.push({ pos: tf.pos, rotY: tf.rotY, color: tf.seatColor });
          }
        }
      });
    });

    // 2. Curved corner sectors between stands (zero gaps!)
    const cornerArcs = [
      [0.44, Math.PI / 2 - 0.56],
      [Math.PI / 2 + 0.56, Math.PI - 0.44],
      [Math.PI + 0.44, (3 * Math.PI) / 2 - 0.56],
      [(3 * Math.PI) / 2 + 0.56, Math.PI * 2 - 0.44],
    ];
    const cornerCols = 9;
    cornerArcs.forEach(([aStart, aEnd]) => {
      for (let c = 0; c < cornerCols; c++) {
        if (c === 4) continue; // mid-corner stair aisle
        const frac = (c + 0.5) / cornerCols;
        const a = aStart + frac * (aEnd - aStart);
        for (let r = 1; r <= ROWS_COUNT; r++) {
          const prof = getRowProfile(r);
          const rx = BOWL_SPEC.rxInner + prof.d;
          const rz = BOWL_SPEC.rzInner + prof.d;
          const { x, z } = superEllipsePoint(a, rx, rz);
          const { nx, nz } = superEllipseNormal(a, rx, rz);
          arr.push({
            pos: [x, prof.y, z],
            rotY: Math.atan2(nx, nz),
            color: prof.seatColor,
          });
        }
      }
    });

    return arr;
  }, [phase, step, selectedStand, selectedBlock]);

  const backRef = useRef();
  const panRef = useRef();
  const bracketRef = useRef();

  useEffect(() => {
    if (!backRef.current || !panRef.current || !bracketRef.current) return;
    const baseMat = new THREE.Matrix4();
    const localMat = new THREE.Matrix4();
    const finalMat = new THREE.Matrix4();
    const qTilt = new THREE.Quaternion();
    const scaleOne = new THREE.Vector3(1, 1, 1);
    const col = new THREE.Color();

    const backLocal = new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0.25, 0.14),
      qTilt.setFromEuler(new THREE.Euler(0.12, 0, 0)),
      scaleOne
    );
    const panLocal = new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0.06, -0.04),
      qTilt.setFromEuler(new THREE.Euler(-0.16, 0, 0)),
      scaleOne
    );
    const brkLocal = new THREE.Matrix4().compose(
      new THREE.Vector3(0, -0.02, 0.08),
      new THREE.Quaternion(),
      scaleOne
    );

    seats.forEach((seat, i) => {
      baseMat.makeRotationY(seat.rotY);
      baseMat.setPosition(seat.pos[0], seat.pos[1], seat.pos[2]);

      finalMat.multiplyMatrices(baseMat, backLocal);
      backRef.current.setMatrixAt(i, finalMat);

      finalMat.multiplyMatrices(baseMat, panLocal);
      panRef.current.setMatrixAt(i, finalMat);

      finalMat.multiplyMatrices(baseMat, brkLocal);
      bracketRef.current.setMatrixAt(i, finalMat);

      col.set(seat.color);
      backRef.current.setColorAt(i, col);
      panRef.current.setColorAt(i, col);
    });

    backRef.current.instanceMatrix.needsUpdate = true;
    panRef.current.instanceMatrix.needsUpdate = true;
    bracketRef.current.instanceMatrix.needsUpdate = true;
    if (backRef.current.instanceColor) backRef.current.instanceColor.needsUpdate = true;
    if (panRef.current.instanceColor) panRef.current.instanceColor.needsUpdate = true;
  }, [seats]);

  return (
    <group key={seats.length}>
      {/* Contoured fold-up backrest */}
      <instancedMesh ref={backRef} args={[null, null, seats.length]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.44, 0.07]} />
        <meshStandardMaterial roughness={0.52} metalness={0.08} />
      </instancedMesh>
      {/* Fold-up seat pan */}
      <instancedMesh ref={panRef} args={[null, null, seats.length]} castShadow receiveShadow>
        <boxGeometry args={[0.50, 0.065, 0.36]} />
        <meshStandardMaterial roughness={0.48} metalness={0.08} />
      </instancedMesh>
      {/* Under-seat bracket */}
      <instancedMesh ref={bracketRef} args={[null, null, seats.length]}>
        <boxGeometry args={[0.08, 0.14, 0.12]} />
        <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
      </instancedMesh>
    </group>
  );
}

// ─── Pulsing Selected Seat Beacon & Vertical Light Pin ───────────────────────
function SelectedSeatBeacon({ position }) {
  const ringRef = useRef();
  const pinRef = useRef();

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 4.2) * 0.16;
      ringRef.current.scale.set(s, s, 1);
    }
    if (pinRef.current) {
      pinRef.current.position.y = 1.05 + Math.sin(t * 3.5) * 0.1;
    }
  });

  return (
    <group position={position}>
      {/* Pulsing emerald ground ring */}
      <mesh ref={ringRef} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.36, 0.50, 28]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.88} side={THREE.DoubleSide} />
      </mesh>
      {/* Subtle vertical light pin */}
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.78, 8]} />
        <meshBasicMaterial color="#34d399" transparent opacity={0.78} />
      </mesh>
      <mesh ref={pinRef} position={[0, 1.05, 0]}>
        <sphereGeometry args={[0.11, 12, 12]} />
        <meshStandardMaterial color="#10b981" emissive="#34d399" emissiveIntensity={1.6} />
      </mesh>
    </group>
  );
}

// ─── Interactive Seat Mesh (Step 3, Generous Collider + Hover Pill) ──────────
function InteractiveSeat({ row, seat, pos, rotY, isSold, isSelected, onClick }) {
  const [hovered, setHovered] = useState(false);
  const baseColor = seatTierColor(row);
  const displayColor = isSelected ? '#10b981' : isSold ? SEAT_COLORS.sold : hovered ? '#fbbf24' : baseColor;
  const emissiveColor = isSelected ? '#10b981' : isSold ? '#000000' : hovered ? '#f59e0b' : baseColor;
  const emissiveInt = isSelected ? 0.65 : hovered ? 0.55 : isSold ? 0 : 0.14;

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {/* Generous invisible hit-target collider for forgiving mobile/pointer raycasting */}
      <mesh
        position={[0, 0.24, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = isSold ? 'not-allowed' : 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (!isSold) onClick({ row, seat });
        }}
      >
        <boxGeometry args={[0.92, 0.76, 0.88]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Backrest */}
      <mesh position={[0, 0.25, 0.14]} rotation={[0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.52, 0.44, 0.07]} />
        <meshStandardMaterial
          color={displayColor}
          emissive={emissiveColor}
          emissiveIntensity={emissiveInt}
          roughness={0.45}
          metalness={0.08}
        />
      </mesh>

      {/* Seat pan */}
      <mesh position={[0, 0.06, -0.04]} rotation={[-0.16, 0, 0]} castShadow>
        <boxGeometry args={[0.50, 0.065, 0.36]} />
        <meshStandardMaterial
          color={displayColor}
          emissive={emissiveColor}
          emissiveIntensity={emissiveInt * 0.7}
          roughness={0.48}
          metalness={0.08}
        />
      </mesh>

      {/* Bracket */}
      <mesh position={[0, -0.02, 0.08]}>
        <boxGeometry args={[0.08, 0.14, 0.12]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.22} />
      </mesh>

      {/* Floating hover pill */}
      {hovered && (
        <Html center position={[0, 0.82, 0]} distanceFactor={24} style={{ pointerEvents: 'none' }}>
          <div
            style={{
              padding: '3px 8px',
              borderRadius: 99,
              background: isSold ? 'rgba(51,65,85,0.95)' : isSelected ? '#059669' : 'rgba(15,23,42,0.94)',
              border: `1px solid ${isSold ? '#94a3b8' : '#34d399'}`,
              color: '#fff',
              fontSize: 10,
              fontWeight: 800,
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(0,0,0,0.45)',
            }}
          >
            Row {row} · Seat {seat}{isSold ? ' · Sold' : ''}
          </div>
        </Html>
      )}
    </group>
  );
}

// ─── Stand & Block Selection Overlays (Steps 1, 2, 3) ────────────────────────
function InteractiveStandOverlays({
  standPrices,
  step,
  phase,
  hoveredStand,
  setHoveredStand,
  selectedStand,
  onSelectStand,
  selectedBlock,
  onSelectBlock,
  selectedSeats,
  onSelectSeat,
  soldSeatsSet,
}) {
  // Build clean curved highlight arcs for Step 1 stands & Step 2 blocks
  const standArcs = useMemo(() => {
    const map = {};
    Object.values(STAND_CONFIGS).forEach((st) => {
      const a0 = st.angleCenter - st.angleSpan / 2;
      const a1 = st.angleCenter + st.angleSpan / 2;
      map[st.id] = buildProfileSweepGeometry(
        [
          { d: 0.7, y: 1.75 },
          { d: 15.1, y: 14.35 },
          { d: 15.1, y: 14.85 },
          { d: 0.7, y: 2.25 },
        ],
        28,
        a0,
        a1,
        false
      );
    });
    return map;
  }, []);

  const blockArcs = useMemo(() => {
    if (!selectedStand || !STAND_CONFIGS[selectedStand]) return [];
    const st = STAND_CONFIGS[selectedStand];
    const bArc = st.angleSpan / st.blocks.length;
    return st.blocks.map((blockId, idx) => {
      const a0 = st.angleCenter - st.angleSpan / 2 + idx * bArc + 0.015;
      const a1 = a0 + bArc - 0.03;
      const geo = buildProfileSweepGeometry(
        [
          { d: 0.7, y: 1.85 },
          { d: 15.0, y: 14.4 },
          { d: 15.0, y: 15.0 },
          { d: 0.7, y: 2.45 },
        ],
        12,
        a0,
        a1,
        false
      );
      const midA = (a0 + a1) / 2;
      const { x, z } = superEllipsePoint(midA, BOWL_SPEC.rxInner + 8.5, BOWL_SPEC.rzInner + 8.5);
      return { blockId, geo, labelPos: [x, 10.6, z] };
    });
  }, [selectedStand]);

  const activeBlockSeats = useMemo(() => {
    if (phase !== 'select' || step < 3 || !selectedStand || !selectedBlock) return [];
    const list = [];
    for (let r = 1; r <= ROWS_COUNT; r++) {
      for (let s = 1; s <= SEATS_PER_ROW; s++) {
        const tf = getSeatTransform(selectedStand, selectedBlock, r, s);
        const key = `${selectedStand}-${selectedBlock}-${r}-${s}`;
        list.push({
          key,
          row: r,
          seat: s,
          pos: tf.pos,
          rotY: tf.rotY,
          isSold: soldSeatsSet.has(key),
        });
      }
    }
    return list;
  }, [phase, step, selectedStand, selectedBlock, soldSeatsSet]);

  return (
    <group>
      {/* Step 1: Stand click zones & floating pills */}
      {phase === 'select' && step === 1 && Object.values(STAND_CONFIGS).map((st) => {
        const isHov = hoveredStand === st.id;
        const isSel = selectedStand === st.id;
        return (
          <group key={st.id}>
            <mesh
              geometry={standArcs[st.id]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredStand(st.id);
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                setHoveredStand(null);
                document.body.style.cursor = 'auto';
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStand(st.id);
              }}
            >
              <meshStandardMaterial
                color={st.color}
                emissive={st.color}
                emissiveIntensity={isHov || isSel ? 0.55 : 0.15}
                transparent
                opacity={isHov || isSel ? 0.42 : 0.14}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            <Html position={st.tooltipPos} center distanceFactor={62}>
              <div
                onClick={() => onSelectStand(st.id)}
                style={{
                  padding: '5px 11px',
                  borderRadius: 99,
                  background: isHov || isSel ? st.color : 'rgba(15, 23, 42, 0.90)',
                  color: '#ffffff',
                  fontSize: 11,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  border: '1px solid rgba(255,255,255,0.3)',
                  boxShadow: '0 6px 16px rgba(0,0,0,0.45)',
                  cursor: 'pointer',
                  transform: isHov ? 'scale(1.08)' : 'scale(1)',
                  transition: 'transform 0.15s ease',
                }}
              >
                {st.shortName} · {formatKES(standPrices[st.id] ?? 1000)}
              </div>
            </Html>
          </group>
        );
      })}

      {/* Step 2: Block arc wedges + Row markers */}
      {phase === 'select' && step === 2 && selectedStand && (
        <>
          {blockArcs.map(({ blockId, geo, labelPos }) => {
            const st = STAND_CONFIGS[selectedStand];
            return (
              <group key={blockId}>
                <mesh
                  geometry={geo}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectBlock(blockId);
                  }}
                >
                  <meshStandardMaterial
                    color={st.color}
                    emissive={st.color}
                    emissiveIntensity={0.32}
                    transparent
                    opacity={0.32}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                  />
                </mesh>
                <Html center position={labelPos} distanceFactor={36}>
                  <button
                    onClick={() => onSelectBlock(blockId)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 12,
                      background: 'rgba(15, 23, 42, 0.94)',
                      color: '#fff',
                      border: `2px solid ${st.color}`,
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      boxShadow: '0 6px 18px rgba(0,0,0,0.5)',
                    }}
                  >
                    Block {blockId}
                  </button>
                </Html>
              </group>
            );
          })}

          {[1, 5, 9, 13, 16].map((r) => {
            const p = getSeatWorldPosition(selectedStand, STAND_CONFIGS[selectedStand].blocks[0], r, 1);
            return (
              <Html key={r} center position={[p[0], p[1] + 0.8, p[2]]} distanceFactor={34}>
                <span
                  style={{
                    fontSize: 9,
                    fontWeight: 700,
                    color: '#e2e8f0',
                    background: 'rgba(2,6,23,0.82)',
                    padding: '2px 5px',
                    borderRadius: 6,
                    whiteSpace: 'nowrap',
                  }}
                >
                  Row {r}
                </span>
              </Html>
            );
          })}
        </>
      )}

      {/* Step 3: Interactive 16×8 seats + Pulsing beacons on selected seats */}
      {activeBlockSeats.map((s) => {
        const isSel = selectedSeats.some((sel) => sel.row === s.row && sel.seat === s.seat);
        return (
          <React.Fragment key={s.key}>
            <InteractiveSeat
              row={s.row}
              seat={s.seat}
              pos={s.pos}
              rotY={s.rotY}
              isSold={s.isSold}
              isSelected={isSel}
              onClick={onSelectSeat}
            />
            {isSel && <SelectedSeatBeacon position={s.pos} />}
          </React.Fragment>
        );
      })}
    </group>
  );
}

// ─── Curved Maasai Shield Facade Decorations (Flush on Colonnade) ───────────
function CurvedMaasaiShield({ position, rotY }) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {/* Crossed ceremonial silver spears */}
      <mesh rotation={[0, 0, 0.36]} position={[0, 0.3, -0.15]}>
        <cylinderGeometry args={[0.09, 0.09, 12.8, 6]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.22} />
      </mesh>
      <mesh rotation={[0, 0, -0.36]} position={[0, 0.3, -0.15]}>
        <cylinderGeometry args={[0.09, 0.09, 12.8, 6]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.8} roughness={0.22} />
      </mesh>
      {/* Curved oval shield shell hugging the colonnade */}
      <mesh scale={[0.72, 1.48, 0.16]} castShadow>
        <sphereGeometry args={[3.2, 22, 16, 0, Math.PI * 2, 0, Math.PI]} />
        <meshStandardMaterial color="#dc2626" roughness={0.42} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0, 0.36]} scale={[0.26, 1.38, 0.12]}>
        <sphereGeometry args={[2.95, 16, 12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0, 0.56]}>
        <boxGeometry args={[0.95, 2.0, 0.16]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.62]}>
        <boxGeometry args={[0.42, 1.18, 0.16]} />
        <meshStandardMaterial color="#16a34a" roughness={0.4} />
      </mesh>
    </group>
  );
}

// ─── Exterior Colonnade, White Space-Frame Roof Trusses, Skylight & Scoreboards ─
function TalantaExteriorAndRoof({ event, isNight }) {
  const scoreboardTex = useMemo(
    () => createScoreboardTexture(event?.home_code, event?.away_code),
    [event?.home_code, event?.away_code]
  );

  const {
    wallGeo,
    outerRoofGeo,
    skylightGeo,
    rings,
    trussStruts,
    colonnadePosts,
    shields,
    speakers,
    scoreboards,
  } = useMemo(() => {
    const wave = (a) => Math.cos(a * 2) * 1.05;
    const roofY = (d, a) => {
      const t = (BOWL_SPEC.roofOuterOffset - d) / (BOWL_SPEC.roofOuterOffset - BOWL_SPEC.roofInnerOffset);
      return 18.4 + wave(a) + t * 3.5;
    };

    // 1. Curved exterior glass/concrete colonnade wall (d = 16.5)
    const wGeo = buildProfileSweepGeometry([
      { d: BOWL_SPEC.exteriorOffset, y: 0 },
      { d: BOWL_SPEC.exteriorOffset, y: (a) => 18.1 + wave(a) },
    ], 128, 0, Math.PI * 2, false);

    // 2. Outer tensioned white PTFE membrane canopy (d = 7.4..18.0)
    const oRoof = buildProfileSweepGeometry([
      { d: BOWL_SPEC.roofOuterOffset, y: (a) => roofY(BOWL_SPEC.roofOuterOffset, a) },
      { d: BOWL_SPEC.skylightSplitOffset, y: (a) => roofY(BOWL_SPEC.skylightSplitOffset, a) },
    ], 128, 0, Math.PI * 2, false);

    // 3. Inner translucent polycarbonate skylight band (d = 2.2..7.4)
    const skyGeo = buildProfileSweepGeometry([
      { d: BOWL_SPEC.skylightSplitOffset, y: (a) => roofY(BOWL_SPEC.skylightSplitOffset, a) },
      { d: BOWL_SPEC.roofInnerOffset, y: (a) => roofY(BOWL_SPEC.roofInnerOffset, a) },
    ], 128, 0, Math.PI * 2, false);

    // 4. Circumferential space-frame steel rings (top & bottom chords)
    const ringList = [
      buildSuperEllipseTube(BOWL_SPEC.roofInnerOffset, (a) => roofY(BOWL_SPEC.roofInnerOffset, a) - 0.12, 128, 0.28),
      buildSuperEllipseTube(BOWL_SPEC.roofInnerOffset + 0.5, (a) => roofY(BOWL_SPEC.roofInnerOffset, a) - 1.15, 128, 0.16),
      buildSuperEllipseTube(BOWL_SPEC.skylightSplitOffset, (a) => roofY(BOWL_SPEC.skylightSplitOffset, a) - 0.12, 128, 0.18),
      buildSuperEllipseTube(BOWL_SPEC.skylightSplitOffset, (a) => roofY(BOWL_SPEC.skylightSplitOffset, a) - 1.15, 128, 0.14),
      buildSuperEllipseTube(12.6, (a) => roofY(12.6, a) - 1.10, 128, 0.14),
      buildSuperEllipseTube(BOWL_SPEC.roofOuterOffset, (a) => roofY(BOWL_SPEC.roofOuterOffset, a) - 0.1, 128, 0.34),
    ];

    // 5. White steel space-frame radial chords, web diagonals & tension cables
    const struts = [];
    const colList = [];
    const bays = 36;
    const addStrut = (p1, p2, r = 0.085) => {
      const mid = p1.clone().add(p2).multiplyScalar(0.5);
      const len = p1.distanceTo(p2);
      const dir = p2.clone().sub(p1).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      struts.push({ mid, len, quat, r });
    };

    for (let i = 0; i < bays; i++) {
      const a = (i / bays) * Math.PI * 2;
      const aNext = ((i + 0.5) / bays) * Math.PI * 2;
      const pt = (d, ang, yOff = 0) => {
        const p = superEllipsePoint(ang, BOWL_SPEC.rxInner + d, BOWL_SPEC.rzInner + d);
        return new THREE.Vector3(p.x, roofY(d, ang) + yOff, p.z);
      };

      const topOut = pt(BOWL_SPEC.roofOuterOffset, a, -0.1);
      const topMid = pt(BOWL_SPEC.skylightSplitOffset, a, -0.1);
      const topIn = pt(BOWL_SPEC.roofInnerOffset, a, -0.1);
      const botOut = pt(16.6, a, -0.8);
      const botMid = pt(BOWL_SPEC.skylightSplitOffset, a, -1.15);
      const botIn = pt(BOWL_SPEC.roofInnerOffset + 0.5, a, -1.15);

      // Top & bottom radial chords
      addStrut(topOut, topIn, 0.09);
      addStrut(botOut, botIn, 0.085);

      // Vertical & diagonal web members
      addStrut(topIn, botIn, 0.065);
      addStrut(topMid, botMid, 0.065);
      addStrut(topMid, botIn, 0.055);
      addStrut(topOut, botMid, 0.055);

      // Cross-bay space-frame bracing
      const botMidNext = pt(BOWL_SPEC.skylightSplitOffset, aNext, -1.15);
      const botInNext = pt(BOWL_SPEC.roofInnerOffset + 0.5, aNext, -1.15);
      addStrut(topMid, botMidNext, 0.045);
      addStrut(topIn, botInNext, 0.045);

      // Exterior angled silver steel V-struts supporting outer roof ring
      const basePt = new THREE.Vector3(
        superEllipsePoint(a, BOWL_SPEC.rxInner + 17.2, BOWL_SPEC.rzInner + 17.2).x,
        0,
        superEllipsePoint(a, BOWL_SPEC.rxInner + 17.2, BOWL_SPEC.rzInner + 17.2).z
      );
      const roofEdgeLeft = pt(BOWL_SPEC.roofOuterOffset, a - 0.045, -0.2);
      const roofEdgeRight = pt(BOWL_SPEC.roofOuterOffset, a + 0.045, -0.2);
      colList.push({
        base: basePt,
        left: roofEdgeLeft,
        right: roofEdgeRight,
      });
    }

    // 6. 8 Kenyan Maasai shields mounted flush on curved exterior colonnade
    const shieldAngles = [0.42, 1.15, 1.99, 2.72, 3.56, 4.29, 5.13, 5.86];
    const shieldArr = shieldAngles.map((a) => {
      const rx = BOWL_SPEC.rxInner + BOWL_SPEC.exteriorOffset + 0.55;
      const rz = BOWL_SPEC.rzInner + BOWL_SPEC.exteriorOffset + 0.55;
      const { x, z } = superEllipsePoint(a, rx, rz);
      const { nx, nz } = superEllipseNormal(a, rx, rz);
      return {
        pos: [x, 9.2, z],
        rotY: Math.atan2(nx, nz),
      };
    });

    // 7. 8 suspended PA line-array speaker clusters under inner ring
    const spkArr = [];
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      const rx = BOWL_SPEC.rxInner + 2.7;
      const rz = BOWL_SPEC.rzInner + 2.7;
      const { x, z } = superEllipsePoint(a, rx, rz);
      const { nx, nz } = superEllipseNormal(a, rx, rz);
      spkArr.push({
        pos: [x, roofY(2.7, a) - 2.1, z],
        rotY: Math.atan2(nx, nz),
      });
    }

    // 8. 2 crisp corner LED scoreboards suspended cleanly inside curved corner truss fascia
    const sbAngles = [Math.PI * 0.75, Math.PI * 1.75];
    const sbArr = sbAngles.map((a) => {
      const rx = BOWL_SPEC.rxInner + 3.4;
      const rz = BOWL_SPEC.rzInner + 3.4;
      const { x, z } = superEllipsePoint(a, rx, rz);
      const { nx, nz } = superEllipseNormal(a, rx, rz);
      return {
        pos: [x, 17.6, z],
        rotY: Math.atan2(nx, nz),
      };
    });

    return {
      wallGeo: wGeo,
      outerRoofGeo: oRoof,
      skylightGeo: skyGeo,
      rings: ringList,
      trussStruts: struts,
      colonnadePosts: colList,
      shields: shieldArr,
      speakers: spkArr,
      scoreboards: sbArr,
    };
  }, []);

  const strutRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (!strutRef.current) return;
    trussStruts.forEach((st, i) => {
      dummy.position.copy(st.mid);
      dummy.quaternion.copy(st.quat);
      dummy.scale.set(st.r / 0.08, st.len, st.r / 0.08);
      dummy.updateMatrix();
      strutRef.current.setMatrixAt(i, dummy.matrix);
    });
    strutRef.current.instanceMatrix.needsUpdate = true;
  }, [trussStruts, dummy]);

  return (
    <group>
      {/* Curved exterior colonnade facade */}
      <mesh geometry={wallGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color={isNight ? '#0f172a' : '#e2e8f0'}
          emissive={isNight ? '#f59e0b' : '#bae6fd'}
          emissiveIntensity={isNight ? 0.22 : 0.08}
          roughness={0.22}
          metalness={0.55}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Angled silver steel V-struts around curved exterior */}
      {colonnadePosts.map((c, idx) => (
        <group key={`vstrut-${idx}`}>
          {[c.left, c.right].map((topPt, j) => {
            const mid = c.base.clone().add(topPt).multiplyScalar(0.5);
            const len = c.base.distanceTo(topPt);
            const dir = topPt.clone().sub(c.base).normalize();
            const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
            return (
              <mesh key={j} position={mid} quaternion={quat} castShadow>
                <cylinderGeometry args={[0.16, 0.22, len, 8]} />
                <meshStandardMaterial color={isNight ? '#cbd5e1' : '#f1f5f9'} metalness={0.78} roughness={0.22} />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* 8 Maasai shields flush on colonnade */}
      {shields.map((sh, i) => (
        <CurvedMaasaiShield key={`shield-${i}`} position={sh.pos} rotY={sh.rotY} />
      ))}

      {/* Outer white PTFE tensioned roof membrane */}
      <mesh geometry={outerRoofGeo} castShadow receiveShadow>
        <meshStandardMaterial
          color={isNight ? '#e2e8f0' : '#ffffff'}
          roughness={0.24}
          metalness={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Translucent polycarbonate inner skylight band */}
      <mesh geometry={skylightGeo}>
        <meshStandardMaterial
          color={isNight ? '#334155' : '#e0f2fe'}
          transparent
          opacity={0.72}
          roughness={0.14}
          metalness={0.1}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* White steel space-frame truss rings & struts */}
      {rings.map((geo, i) => (
        <mesh key={`ring-${i}`} geometry={geo}>
          <meshStandardMaterial
            color={i === 0 ? '#f8fafc' : '#e2e8f0'}
            emissive={isNight && i === 0 ? '#38bdf8' : '#000000'}
            emissiveIntensity={isNight && i === 0 ? 0.35 : 0}
            metalness={0.65}
            roughness={0.25}
          />
        </mesh>
      ))}
      <instancedMesh ref={strutRef} args={[null, null, trussStruts.length]}>
        <cylinderGeometry args={[0.08, 0.08, 1, 6]} />
        <meshStandardMaterial color="#f8fafc" metalness={0.55} roughness={0.28} />
      </instancedMesh>

      {/* Suspended black stadium PA line-array speakers */}
      {speakers.map((sp, i) => (
        <group key={`spk-${i}`} position={sp.pos} rotation={[0, sp.rotY, 0]}>
          <mesh position={[0, 1.0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.0, 6]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} />
          </mesh>
          <mesh rotation={[0.35, 0, 0]}>
            <boxGeometry args={[1.3, 0.9, 0.65]} />
            <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.35} />
          </mesh>
        </group>
      ))}

      {/* Corner LED Scoreboards integrated inside corner truss fascia (zero wall bleed) */}
      {scoreboards.map((sb, i) => (
        <group key={`sb-${i}`} position={sb.pos} rotation={[0, sb.rotY, 0]}>
          {/* Suspension struts to truss */}
          {[-2.8, 2.8].map((sx, j) => (
            <mesh key={j} position={[sx, 2.2, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 2.6, 6]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.8} />
            </mesh>
          ))}
          {/* Scoreboard chassis */}
          <mesh>
            <boxGeometry args={[9.2, 3.4, 0.45]} />
            <meshStandardMaterial color="#020617" metalness={0.65} roughness={0.3} />
          </mesh>
          {/* Glowing inward-facing LED display */}
          <mesh position={[0, 0, -0.24]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[8.8, 3.05]} />
            <meshStandardMaterial
              map={scoreboardTex}
              emissiveMap={scoreboardTex}
              emissive="#ffffff"
              emissiveIntensity={isNight ? 0.95 : 0.55}
              roughness={0.25}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ─── Lush PBR Grass Pitch, Animated Corner Flags & Perimeter LED Boards ──────
function Pitch({ isNight, weather = {} }) {
  const pitchTex = useMemo(() => createPitchTexture(isNight), [isNight]);
  const ledMpesaTex = useMemo(() => createLedRibbonTexture('M-PESA EXPRESS', '#064e3b', '#22c55e'), []);
  const ledTalantaTex = useMemo(() => createLedRibbonTexture('TALANTA SPORTS CITY 2027', '#0f172a', '#ef4444'), []);
  const ledHarambeeTex = useMemo(() => createLedRibbonTexture('HARAMBEE STARS · NAIROBI', '#1e1b4b', '#38bdf8'), []);

  // Exact super-ellipse apron so turf meets 1.4m retaining wall cleanly
  const apronGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const segs = 96;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const { x, z } = superEllipsePoint(a, BOWL_SPEC.rxInner + 0.05, BOWL_SPEC.rzInner + 0.05);
      if (i === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    }
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  const flagRefs = useRef([]);
  const windSpeed = weather?.windSpeed ?? 12;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const freq = 2.6 + windSpeed * 0.12;
    const amp = 0.14 + Math.min(windSpeed, 35) * 0.006;
    flagRefs.current.forEach((mesh, idx) => {
      if (!mesh) return;
      mesh.rotation.y = Math.sin(t * freq + idx * 1.4) * amp;
      mesh.rotation.z = Math.cos(t * freq * 0.8 + idx) * (amp * 0.35);
    });
  });

  return (
    <group>
      {/* Turf apron tightly meeting retaining wall */}
      <mesh geometry={apronGeo} position={[0, -0.02, 0]} receiveShadow>
        <meshStandardMaterial color={isNight ? '#064e3b' : '#15803d'} roughness={0.92} />
      </mesh>

      {/* Main procedural mowed grass pitch */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[46, 28]} />
        <meshStandardMaterial map={pitchTex} roughness={0.85} metalness={0.02} />
      </mesh>

      {/* 3D Goalposts + fine mesh nets */}
      {[-22.0, 22.0].map((gx) => {
        const dir = gx < 0 ? -1 : 1;
        return (
          <group key={gx} position={[gx, 0, 0]}>
            <mesh position={[0, 1.2, -3.2]} castShadow>
              <cylinderGeometry args={[0.085, 0.085, 2.4, 8]} />
              <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.25} />
            </mesh>
            <mesh position={[0, 1.2, 3.2]} castShadow>
              <cylinderGeometry args={[0.085, 0.085, 2.4, 8]} />
              <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.25} />
            </mesh>
            <mesh position={[0, 2.4, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.085, 0.085, 6.5, 8]} />
              <meshStandardMaterial color="#f8fafc" metalness={0.4} roughness={0.25} />
            </mesh>
            <mesh position={[dir * 0.95, 1.2, 0]}>
              <boxGeometry args={[1.8, 2.32, 6.32]} />
              <meshStandardMaterial color="#f8fafc" wireframe transparent opacity={0.36} />
            </mesh>
          </group>
        );
      })}

      {/* Wind-animated corner flags */}
      {[[-21.9, -12.9], [-21.9, 12.9], [21.9, -12.9], [21.9, 12.9]].map(([cx, cz], idx) => (
        <group key={idx} position={[cx, 0, cz]}>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.038, 0.038, 1.3, 6]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          <group ref={(el) => (flagRefs.current[idx] = el)} position={[0, 1.15, 0]}>
            <mesh position={[0.19, 0, 0]}>
              <boxGeometry args={[0.38, 0.24, 0.03]} />
              <meshStandardMaterial color="#dc2626" roughness={0.6} />
            </mesh>
          </group>
        </group>
      ))}

      {/* Team dugouts tucked cleanly inside retaining wall */}
      {[-6.5, 6.5].map((dx, i) => (
        <mesh key={i} position={[dx, 0.72, 16.4]} castShadow>
          <boxGeometry args={[6.2, 1.4, 1.3]} />
          <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.45} roughness={0.12} />
        </mesh>
      ))}

      {/* Perimeter LED Ribbon Boards (well inside 1.4m retaining wall, zero clipping) */}
      <mesh position={[0, 0.45, -17.6]}>
        <boxGeometry args={[34, 0.85, 0.24]} />
        <meshStandardMaterial
          map={ledTalantaTex}
          emissiveMap={ledTalantaTex}
          emissive="#ffffff"
          emissiveIntensity={isNight ? 0.95 : 0.45}
        />
      </mesh>
      <mesh position={[0, 0.45, 17.6]} rotation={[0, Math.PI, 0]}>
        <boxGeometry args={[34, 0.85, 0.24]} />
        <meshStandardMaterial
          map={ledMpesaTex}
          emissiveMap={ledMpesaTex}
          emissive="#ffffff"
          emissiveIntensity={isNight ? 0.95 : 0.45}
        />
      </mesh>
      <mesh position={[-25.8, 0.45, 0]} rotation={[0, Math.PI / 2, 0]}>
        <boxGeometry args={[18, 0.85, 0.24]} />
        <meshStandardMaterial
          map={ledHarambeeTex}
          emissiveMap={ledHarambeeTex}
          emissive="#ffffff"
          emissiveIntensity={isNight ? 0.95 : 0.45}
        />
      </mesh>
      <mesh position={[25.8, 0.45, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <boxGeometry args={[18, 0.85, 0.24]} />
        <meshStandardMaterial
          map={ledMpesaTex}
          emissiveMap={ledMpesaTex}
          emissive="#ffffff"
          emissiveIntensity={isNight ? 0.95 : 0.45}
        />
      </mesh>
    </group>
  );
}

// ─── Wind-Animated Nairobi Surroundings, Plaza, Trees, Traffic & Clouds ──────
function NairobiSurroundings({ isNight, weather = {} }) {
  const trafficRef = useRef([]);
  const treeCanopyRefs = useRef([]);
  const cloudRefs = useRef([]);
  const grassRef = useRef();

  const windSpeed = weather?.windSpeed ?? 12;

  // Stepped super-ellipse entry plaza matching stadium curve cleanly
  const { innerPlazaGeo, outerPlazaGeo } = useMemo(() => {
    const buildRing = (dIn, dOut, yTop) =>
      buildProfileSweepGeometry([
        { d: dIn, y: yTop },
        { d: dOut, y: yTop },
        { d: dOut, y: -0.35 },
        { d: dIn, y: -0.35 },
      ], 96, 0, Math.PI * 2, false);
    return {
      innerPlazaGeo: buildRing(BOWL_SPEC.exteriorOffset, BOWL_SPEC.exteriorOffset + 6.5, -0.05),
      outerPlazaGeo: buildRing(BOWL_SPEC.exteriorOffset + 6.5, BOWL_SPEC.exteriorOffset + 10.2, -0.18),
    };
  }, []);

  const trees = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 52; i++) {
      const angle = (i / 52) * Math.PI * 2;
      const dist = 30 + (i % 4) * 7.5; // well outside outer plaza (26.7)
      const { x, z } = superEllipsePoint(angle, BOWL_SPEC.rxInner + dist, BOWL_SPEC.rzInner + dist);
      // Keep Ngong Road corridor (z in 52..76) and floodlight pylons clear
      if (z > 50 && z < 78) continue;
      arr.push({
        pos: [x, -0.32, z],
        scale: 0.85 + (i % 3) * 0.24,
        isJacaranda: i % 4 === 0,
        phase: i * 0.7,
      });
    }
    return arr;
  }, []);

  // Perimeter grass tufts for wind wave animation
  const grassTufts = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 240; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const dist = 28 + (i % 18) * 3.8;
      const { x, z } = superEllipsePoint(a, BOWL_SPEC.rxInner + dist, BOWL_SPEC.rzInner + dist);
      if (z > 53 && z < 74) continue;
      arr.push({ x, z, scale: 0.7 + (i % 5) * 0.18, phase: i * 0.45 });
    }
    return arr;
  }, []);

  const grassDummy = useMemo(() => new THREE.Object3D(), []);
  const carColors = ['#f8fafc', '#1e293b', '#dc2626', '#0284c7', '#f59e0b', '#e2e8f0'];

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const windFreq = 1.3 + windSpeed * 0.05;
    const windAmp = 0.03 + Math.min(windSpeed, 35) * 0.0018;

    // Moving Ngong Road traffic
    trafficRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const speed = idx % 2 === 0 ? 11 : -13;
      const offset = ((t * speed + idx * 36) % 260) - 130;
      mesh.position.x = offset;
    });

    // Wind sway on Acacia & Jacaranda tree canopies
    treeCanopyRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const ph = trees[idx]?.phase ?? 0;
      grp.rotation.z = Math.sin(t * windFreq + ph) * windAmp;
      grp.rotation.x = Math.cos(t * windFreq * 0.75 + ph) * (windAmp * 0.65);
    });

    // Wind wave on perimeter grass tufts
    if (grassRef.current) {
      grassTufts.forEach((g, i) => {
        grassDummy.position.set(g.x, -0.15, g.z);
        grassDummy.rotation.set(
          Math.cos(t * (windFreq + 0.6) + g.phase) * windAmp * 3.5,
          g.phase,
          Math.sin(t * (windFreq + 0.6) + g.phase) * windAmp * 4.5
        );
        grassDummy.scale.setScalar(g.scale);
        grassDummy.updateMatrix();
        grassRef.current.setMatrixAt(i, grassDummy.matrix);
      });
      grassRef.current.instanceMatrix.needsUpdate = true;
    }

    // Gentle cloud drift
    cloudRefs.current.forEach((cl, idx) => {
      if (!cl) return;
      cl.position.x = ((cl.userData.baseX + t * (0.4 + windSpeed * 0.04)) % 320) - 160;
    });
  });

  return (
    <group>
      {/* Jamhuri Park lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.35, 0]} receiveShadow>
        <planeGeometry args={[500, 500]} />
        <meshStandardMaterial color={isNight ? '#0b1322' : '#4d8b55'} roughness={0.9} />
      </mesh>

      {/* Wind-animated grass tufts */}
      <instancedMesh ref={grassRef} args={[null, null, grassTufts.length]}>
        <coneGeometry args={[0.28, 0.68, 4]} />
        <meshStandardMaterial color={isNight ? '#14532d' : '#16a34a'} roughness={0.85} />
      </instancedMesh>

      {/* Stepped Oval Entry Plaza & Radial Walkways */}
      <mesh geometry={innerPlazaGeo} receiveShadow>
        <meshStandardMaterial color={isNight ? '#1e293b' : '#f1f5f9'} roughness={0.65} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={outerPlazaGeo} receiveShadow>
        <meshStandardMaterial color={isNight ? '#0f172a' : '#cbd5e1'} roughness={0.75} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.20, 0]} receiveShadow>
        <planeGeometry args={[10, 124]} />
        <meshStandardMaterial color={isNight ? '#334155' : '#e2e8f0'} roughness={0.75} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.20, 0]} receiveShadow>
        <planeGeometry args={[138, 10]} />
        <meshStandardMaterial color={isNight ? '#334155' : '#e2e8f0'} roughness={0.75} />
      </mesh>

      {/* 4 Exterior Floodlight Pylons cleanly outside plaza */}
      {[[-50, 0, 39], [50, 0, 39], [-50, 0, -39], [50, 0, -39]].map(([mx, my, mz], idx) => (
        <group key={`mast-${idx}`} position={[mx, my, mz]}>
          <mesh position={[0, 14, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.62, 28, 10]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.75} roughness={0.25} />
          </mesh>
          <mesh position={[0, 28.2, 0]}>
            <boxGeometry args={[4.2, 1.8, 1.2]} />
            <meshStandardMaterial color="#ffffff" emissive={isNight ? '#fef08a' : '#f8fafc'} emissiveIntensity={isNight ? 2.4 : 0.3} />
          </mesh>
        </group>
      ))}

      {/* Ngong Road Highway with Multi-Part Cars & Matatus */}
      <group position={[0, -0.22, 64]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[380, 12]} />
          <meshStandardMaterial color={isNight ? '#0f172a' : '#334155'} roughness={0.85} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <planeGeometry args={[380, 0.35]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const dir = i % 2 === 0 ? 1 : -1;
          const isMatatu = i === 1 || i === 4;
          return (
            <group
              key={i}
              ref={(el) => (trafficRef.current[i] = el)}
              position={[i * 42 - 105, 0.35, dir === 1 ? -2.8 : 2.8]}
              rotation={[0, dir === 1 ? 0 : Math.PI, 0]}
            >
              <mesh position={[0, 0.42, 0]} castShadow>
                <boxGeometry args={[isMatatu ? 4.4 : 3.6, 0.65, 1.75]} />
                <meshStandardMaterial color={carColors[i]} roughness={0.25} metalness={0.55} />
              </mesh>
              <mesh position={[isMatatu ? -0.1 : -0.25, 0.96, 0]} castShadow>
                <boxGeometry args={[isMatatu ? 3.5 : 2.1, 0.58, 1.56]} />
                <meshStandardMaterial color="#0f172a" roughness={0.12} metalness={0.85} />
              </mesh>
              {[-1.15, 1.15].map((wx, wi) =>
                [-0.85, 0.85].map((wz, wj) => (
                  <mesh key={`w-${wi}-${wj}`} position={[wx, 0.22, wz]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.32, 0.32, 0.24, 12]} />
                    <meshStandardMaterial color="#090d16" roughness={0.8} />
                  </mesh>
                ))
              )}
              <mesh position={[1.82, 0.45, 0]}>
                <boxGeometry args={[0.08, 0.22, 1.4]} />
                <meshBasicMaterial color={isNight ? '#fef08a' : '#ffffff'} />
              </mesh>
              <mesh position={[-1.82, 0.45, 0]}>
                <boxGeometry args={[0.08, 0.22, 1.4]} />
                <meshBasicMaterial color="#ef4444" />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Streetlamps along Ngong Road */}
      {[-90, -55, -20, 20, 55, 90].map((lx, idx) => (
        <group key={`lamp-${idx}`} position={[lx, -0.2, 56.5]}>
          <mesh position={[0, 3.2, 0]}>
            <cylinderGeometry args={[0.11, 0.16, 6.4, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 6.4, 0.6]}>
            <boxGeometry args={[0.45, 0.2, 1.2]} />
            <meshStandardMaterial color="#fef9c3" emissive="#facc15" emissiveIntensity={isNight ? 2.5 : 0.3} />
          </mesh>
        </group>
      ))}

      {/* Distant Nairobi CBD Skyline Towers */}
      {[
        [-95, 16, -138, 10, 32, 10],
        [-78, 22, -144, 12, 44, 12],
        [-58, 14, -140, 9, 28, 9],
        [62, 19, -142, 11, 38, 11],
        [82, 25, -147, 13, 50, 13],
        [102, 15, -138, 10, 30, 10],
      ].map(([bx, by, bz, bw, bh, bd], idx) => (
        <mesh key={`tower-${idx}`} position={[bx, by, bz]}>
          <boxGeometry args={[bw, bh, bd]} />
          <meshStandardMaterial color={isNight ? '#1e293b' : '#cbd5e1'} roughness={0.3} metalness={0.55} />
        </mesh>
      ))}

      {/* Wind-animated Multi-Sphere Acacia & Jacaranda Trees */}
      {trees.map((t, idx) => (
        <group key={idx} position={t.pos} scale={t.scale}>
          <mesh position={[0, 1.5, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.36, 3.0, 8]} />
            <meshStandardMaterial color="#5c4033" roughness={0.9} />
          </mesh>
          <group ref={(el) => (treeCanopyRefs.current[idx] = el)} position={[0, 2.7, 0]}>
            <mesh position={[0, 0.9, 0]} castShadow>
              <dodecahedronGeometry args={[2.15, 1]} />
              <meshStandardMaterial
                color={isNight ? '#14532d' : t.isJacaranda ? '#8b5cf6' : '#16a34a'}
                roughness={0.82}
              />
            </mesh>
            <mesh position={[1.05, 0.45, 0.55]} castShadow>
              <dodecahedronGeometry args={[1.4, 1]} />
              <meshStandardMaterial
                color={isNight ? '#166534' : t.isJacaranda ? '#a78bfa' : '#22c55e'}
                roughness={0.82}
              />
            </mesh>
          </group>
        </group>
      ))}

      {/* Drifting Nairobi Sky Clouds (Daytime) */}
      {!isNight && [
        { x: -75, y: 78, z: -95, s: 1.3 },
        { x: 25, y: 86, z: -115, s: 1.6 },
        { x: 95, y: 74, z: -70, s: 1.15 },
        { x: -35, y: 82, z: 110, s: 1.2 },
      ].map((c, idx) => (
        <group
          key={`cloud-${idx}`}
          ref={(el) => (cloudRefs.current[idx] = el)}
          userData={{ baseX: c.x }}
          position={[c.x, c.y, c.z]}
          scale={c.s}
        >
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[5.5, 12, 10]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={weather?.isCloudy ? 0.92 : 0.78} roughness={1} />
          </mesh>
          <mesh position={[5.2, -0.8, 0.5]}>
            <sphereGeometry args={[4.1, 10, 8]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={weather?.isCloudy ? 0.92 : 0.78} roughness={1} />
          </mesh>
          <mesh position={[-5.0, -0.9, -0.4]}>
            <sphereGeometry args={[3.9, 10, 8]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={weather?.isCloudy ? 0.92 : 0.78} roughness={1} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ─── Main Scene Export ────────────────────────────────────────────────────────
export default function StadiumScene({
  event,
  isNight,
  weather = {},
  phase,
  step,
  selectedStand,
  onSelectStand,
  selectedBlock,
  onSelectBlock,
  selectedSeat,
  selectedSeats,
  focusedSeat,
  onSelectSeat,
  soldSeats,
  isFirstPerson,
  resetSignal,
}) {
  const [hoveredStand, setHoveredStand] = useState(null);

  const activeSelectedSeats = useMemo(() => {
    if (Array.isArray(selectedSeats)) return selectedSeats;
    return selectedSeat ? [selectedSeat] : [];
  }, [selectedSeats, selectedSeat]);

  const activeFocusedSeat = focusedSeat || activeSelectedSeats[activeSelectedSeats.length - 1] || null;

  const soldSeatsSet = useMemo(() => {
    const set = new Set();
    for (const s of soldSeats || []) {
      set.add(`${s.stand_id}-${s.block_id}-${s.row_num}-${s.seat_num}`);
    }
    return set;
  }, [soldSeats]);

  const standPrices = event?.stand_prices || { main: 15000, east: 3500, north: 1500, south: 1000 };
  const skyColor = isNight ? '#060c1a' : weather?.isRainy ? '#64748b' : weather?.isCloudy ? '#7dd3fc' : '#38bdf8';

  return (
    <Canvas
      shadows
      camera={{ position: OVERVIEW_CAMERA.position, fov: OVERVIEW_CAMERA.fov, near: 0.1, far: 520 }}
      style={{ width: '100%', height: '100%' }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
    >
      {/* Nairobi Sky & Atmospheric Fog */}
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[isNight ? '#060c1a' : weather?.isCloudy ? '#cbd5e1' : '#bae6fd', 165, 420]} />

      {isNight && <Stars radius={160} depth={55} count={2500} factor={3.5} fade />}

      {/* Local procedural Environment for crisp PBR reflections on handrails & glass (zero external fetches) */}
      <Environment resolution={128} frames={1} environmentIntensity={isNight ? 0.25 : 0.65}>
        <Lightformer form="ring" intensity={isNight ? 0.8 : 2.2} color={isNight ? '#93c5fd' : '#ffffff'} position={[0, 30, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[40, 40, 1]} />
        <Lightformer form="rect" intensity={isNight ? 0.4 : 1.4} color={isNight ? '#1e3a8a' : '#fef3c7'} position={[40, 15, 30]} scale={[30, 12, 1]} />
      </Environment>

      {/* Bright Nairobi Daylight / Floodlight Illumination */}
      <hemisphereLight args={[isNight ? '#1e3a8a' : '#e0f2fe', isNight ? '#0f172a' : '#4ade80', isNight ? 0.55 : 1.15]} />
      <ambientLight intensity={isNight ? 0.42 : 0.78} />
      <directionalLight
        position={isNight ? [-35, 65, 25] : [80, 58, 60]}
        intensity={isNight ? 0.85 : 1.65}
        color={isNight ? '#93c5fd' : '#fff7ed'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={240}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-bias={-0.0004}
      />
      {isNight && (
        <pointLight position={[0, 32, 0]} intensity={2.6} distance={120} color="#fef9c3" />
      )}
      <directionalLight
        position={[isNight ? 20 : -45, 32, isNight ? -40 : 60]}
        intensity={isNight ? 0.3 : 0.48}
        color={isNight ? '#1e3a5f' : '#ffe4b5'}
      />

      <ContactShadows
        position={[0, -0.33, 0]}
        opacity={isNight ? 0.35 : 0.42}
        scale={145}
        blur={2.2}
        far={28}
        resolution={512}
        frames={1}
      />

      <NairobiSurroundings isNight={isNight} weather={weather} />
      <CurvedBowlStructure isNight={isNight} />
      <BowlInstancedSeats
        phase={phase}
        step={step}
        selectedStand={selectedStand}
        selectedBlock={selectedBlock}
      />
      <TalantaExteriorAndRoof event={event} isNight={isNight} />
      <Pitch isNight={isNight} weather={weather} />

      <InteractiveStandOverlays
        standPrices={standPrices}
        step={step}
        phase={phase}
        hoveredStand={hoveredStand}
        setHoveredStand={setHoveredStand}
        selectedStand={selectedStand}
        onSelectStand={onSelectStand}
        selectedBlock={selectedBlock}
        onSelectBlock={onSelectBlock}
        selectedSeats={activeSelectedSeats}
        onSelectSeat={onSelectSeat}
        soldSeatsSet={soldSeatsSet}
      />

      <CameraController
        phase={phase}
        step={step}
        selectedStand={selectedStand}
        selectedBlock={selectedBlock}
        focusedSeat={activeFocusedSeat}
        isFirstPerson={isFirstPerson}
        resetSignal={resetSignal}
      />
    </Canvas>
  );
}
