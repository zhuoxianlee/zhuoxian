import type { AnimState } from '../types';

/** Per-frame mutable state (never stored in React/zustand, so moving agents cost zero re-renders). */
export interface Runtime {
  x: number;
  z: number;
  yaw: number;
  path: [number, number][];
  goalSeq: number;
  /** 0 = standing, 1 = fully seated */
  sit: number;
  /** seat spot currently sat on (x,z then hold the stand point next to it) */
  seatId?: string;
  /** stride phase for walk/run */
  phase: number;
  speed: number;
  moving: boolean;
  state: AnimState;
  /** seconds in current state */
  stateTime: number;
  /** seconds since spawn (used for fade-in) */
  age: number;
}

export const runtime = new Map<string, Runtime>();
