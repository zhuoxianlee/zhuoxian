import type { AnimState } from '../types';

/** Target joint angles (radians) + hips height. Everything the 11-state controller animates. */
export interface Pose {
  hipsY: number;
  hipsRx: number;
  torsoX: number;
  torsoY: number;
  torsoZ: number;
  headX: number;
  headY: number;
  lShX: number;
  lShZ: number;
  rShX: number;
  rShZ: number;
  lEl: number;
  rEl: number;
  lHipX: number;
  rHipX: number;
  lHipZ: number;
  rHipZ: number;
  lKn: number;
  rKn: number;
}

export const STANDING_ONLY = new Set<AnimState>(['Celebrating', 'HandingOff', 'WhiteboardPlanning', 'Walking', 'Running']);
export const SEATED_HIPS_Y = 0.5;

export function neutral(): Pose {
  return {
    hipsY: 0.92, hipsRx: 0, torsoX: 0, torsoY: 0, torsoZ: 0, headX: 0, headY: 0,
    lShX: 0, lShZ: 0.08, rShX: 0, rShZ: -0.08, lEl: -0.12, rEl: -0.12,
    lHipX: 0, rHipX: 0, lHipZ: 0, rHipZ: 0, lKn: 0.04, rKn: 0.04,
  };
}

/**
 * Compute the pose for `state` at time t.
 * @param phase stride phase (walk/run)
 * @param sit 0 = standing, 1 = seated (legs/hips blend toward the chair)
 * @param st seconds spent in the current state
 */
export function computePose(state: AnimState, t: number, phase: number, sit: number, st: number, seed: number): Pose {
  const p = neutral();
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const breathe = Math.sin(t * 1.7 + seed);
  p.torsoX = 0.015 * breathe;

  switch (state) {
    case 'Idle': {
      p.headY = Math.sin(t * 0.45 + seed) * 0.5;
      p.headX = Math.sin(t * 0.31 + seed) * 0.06;
      p.lShZ = 0.1 + 0.02 * breathe;
      p.rShZ = -0.1 - 0.02 * breathe;
      p.hipsY = 0.92 + 0.004 * breathe;
      p.torsoZ = Math.sin(t * 0.25 + seed) * 0.02;
      break;
    }
    case 'Walking':
    case 'HandingOff': {
      p.lHipX = -s * 0.5;
      p.rHipX = s * 0.5;
      p.lKn = 0.05 + Math.max(0, c) * 0.75;
      p.rKn = 0.05 + Math.max(0, -c) * 0.75;
      p.lShX = s * 0.42;
      p.rShX = -s * 0.42;
      p.lEl = -0.25 - Math.max(0, s) * 0.2;
      p.rEl = -0.25 - Math.max(0, -s) * 0.2;
      p.hipsY = 0.9 + 0.035 * (1 - Math.abs(s));
      p.torsoY = s * 0.07;
      p.torsoX = 0.04;
      if (state === 'HandingOff') {
        p.rShX = -1.2;
        p.rShZ = -0.05;
        p.rEl = -0.35;
        p.headX = 0.05;
      }
      break;
    }
    case 'Running': {
      p.lHipX = -s * 0.85;
      p.rHipX = s * 0.85;
      p.lKn = 0.2 + Math.max(0, c) * 1.35;
      p.rKn = 0.2 + Math.max(0, -c) * 1.35;
      p.lShX = s * 0.8;
      p.rShX = -s * 0.8;
      p.lEl = -1.45;
      p.rEl = -1.45;
      p.hipsY = 0.85 + 0.09 * (1 - Math.abs(s));
      p.torsoX = 0.24;
      p.torsoY = s * 0.12;
      p.headX = -0.15;
      break;
    }
    case 'SittingIdle': {
      p.lShX = -0.35;
      p.rShX = -0.4;
      p.lEl = -0.85;
      p.rEl = -0.8;
      p.lShZ = 0.12;
      p.rShZ = -0.12;
      p.headY = Math.sin(t * 0.35 + seed) * 0.35;
      p.headX = 0.05 + Math.sin(t * 0.5 + seed) * 0.05;
      p.torsoX = -0.04 + 0.015 * breathe;
      break;
    }
    case 'Typing': {
      const k = Math.sin(t * 17 + seed);
      const k2 = Math.sin(t * 19 + seed + 1.7);
      p.lShX = -0.62;
      p.rShX = -0.62;
      p.lShZ = 0.18;
      p.rShZ = -0.18;
      p.lEl = -0.85 + k * 0.1;
      p.rEl = -0.85 + k2 * 0.1;
      p.headX = 0.14 + Math.sin(t * 0.7) * 0.03;
      p.headY = Math.sin(t * 0.4 + seed) * 0.12;
      p.torsoX = 0.1;
      break;
    }
    case 'WhiteboardPlanning': {
      const g = Math.sin(t * 2.1 + seed);
      p.rShX = -1.95 + g * 0.3;
      p.rShZ = -0.25 + Math.sin(t * 1.3) * 0.15;
      p.rEl = -0.25 - Math.max(0, g) * 0.3;
      p.lShX = -0.45;
      p.lEl = -0.9;
      p.headX = -0.12;
      p.headY = Math.sin(t * 0.8) * 0.2;
      p.torsoY = Math.sin(t * 0.6) * 0.1;
      p.lHipX = Math.sin(t * 0.5) * 0.04;
      p.rHipX = -Math.sin(t * 0.5) * 0.04;
      break;
    }
    case 'Talking': {
      const a = Math.sin(t * 3.1 + seed);
      const b = Math.sin(t * 2.6 + seed + 2);
      p.lShX = -0.55 + a * 0.28;
      p.rShX = -0.5 + b * 0.3;
      p.lShZ = 0.2 + Math.max(0, a) * 0.2;
      p.rShZ = -0.2 - Math.max(0, b) * 0.2;
      p.lEl = -1.15 + b * 0.3;
      p.rEl = -1.1 + a * 0.3;
      p.headX = Math.sin(t * 5 + seed) * 0.06;
      p.headY = Math.sin(t * 0.9 + seed) * 0.25;
      p.torsoY = a * 0.06;
      break;
    }
    case 'WaitingApproval': {
      p.rShX = -2.95;
      p.rShZ = -0.15 + Math.sin(t * 6) * 0.22;
      p.rEl = -0.2;
      p.lShX = -0.3;
      p.lEl = -0.6;
      p.headX = -0.18;
      p.headY = Math.sin(t * 1.2) * 0.15;
      p.torsoZ = 0.05;
      break;
    }
    case 'Celebrating': {
      const j = Math.max(0, Math.sin(t * 7.5 + seed));
      p.hipsY = 0.92 + j * 0.2 - (1 - j) * 0.04;
      p.lKn = 0.3 * (1 - j);
      p.rKn = 0.3 * (1 - j);
      p.lHipX = -0.15 * (1 - j);
      p.rHipX = -0.15 * (1 - j);
      p.lShX = -2.7 + Math.sin(t * 15) * 0.25;
      p.rShX = -2.7 + Math.sin(t * 15 + 1) * 0.25;
      p.lShZ = 0.35;
      p.rShZ = -0.35;
      p.lEl = -0.55;
      p.rEl = -0.55;
      p.headX = -0.2;
      break;
    }
    case 'CoffeeBreak': {
      const cyc = (st + seed) % 5.5;
      const sip = cyc > 4 ? Math.sin(((cyc - 4) / 1.5) * Math.PI) : 0;
      p.rShX = -0.4 - sip * 0.45;
      p.rShZ = -0.12;
      p.rEl = -1.35 - sip * 0.75;
      p.lShZ = 0.12;
      p.lEl = -0.2;
      p.headX = -sip * 0.22;
      p.headY = sip ? 0 : Math.sin(t * 0.4 + seed) * 0.4;
      break;
    }
  }

  if (sit > 0) {
    const e = sit * sit * (3 - 2 * sit);
    const legs = (v: number, seated: number) => v + (seated - v) * e;
    p.hipsY = legs(p.hipsY, SEATED_HIPS_Y);
    p.lHipX = legs(p.lHipX, -1.5);
    p.rHipX = legs(p.rHipX, -1.5);
    p.lHipZ = legs(0, 0.06);
    p.rHipZ = legs(0, -0.06);
    p.lKn = legs(p.lKn, 1.5);
    p.rKn = legs(p.rKn, 1.5);
  }
  return p;
}
