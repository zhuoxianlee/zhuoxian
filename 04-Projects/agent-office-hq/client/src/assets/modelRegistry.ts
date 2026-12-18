// Optional .glb drop-in registry.
// Everything renders procedurally by default (zero external URLs). To swap in real assets:
//   1. put files in client/public/models/ (e.g. Synty-style props, a Mixamo-rigged character)
//   2. set `enabled: true` for that entry below — scene logic does not change.
import type { AnimState } from '../types';
import type { FurnitureKind } from '../world/layout';

export interface PropModel {
  url: string;
  enabled: boolean;
  scale?: number;
  /** extra rotation (radians) applied after the furniture's own rotation */
  rotY?: number;
  /** vertical offset so the model's bottom sits on Y = 0 */
  y?: number;
}

export type PropKind = FurnitureKind | 'officeChair' | 'meetingChair';

export const PROP_MODELS: Partial<Record<PropKind, PropModel>> = {
  podDesk: { url: '/models/desk.glb', enabled: false },
  execDesk: { url: '/models/exec_desk.glb', enabled: false },
  qaDesk: { url: '/models/desk.glb', enabled: false },
  meetingTable: { url: '/models/meeting_table.glb', enabled: false },
  couch: { url: '/models/couch.glb', enabled: false },
  counter: { url: '/models/kitchen_counter.glb', enabled: false },
  cooler: { url: '/models/water_cooler.glb', enabled: false },
  plant: { url: '/models/plant.glb', enabled: false },
  tree: { url: '/models/tree.glb', enabled: false },
  officeChair: { url: '/models/office_chair.glb', enabled: false },
  meetingChair: { url: '/models/meeting_chair.glb', enabled: false },
};

export interface CharacterModel {
  url: string;
  enabled: boolean;
  scale?: number;
  /** clip name inside the .glb for each of the 11 office states (Mixamo names work as-is) */
  clips: Partial<Record<AnimState, string>>;
}

/** A Mixamo-rigged character with clips; used for every agent when enabled (tinted by role color). */
export const CHARACTER_MODEL: CharacterModel = {
  url: '/models/office_worker.glb',
  enabled: false,
  scale: 1,
  clips: {
    Idle: 'Idle',
    Walking: 'Walking',
    Running: 'Running',
    SittingIdle: 'Sitting Idle',
    Typing: 'Typing',
    WhiteboardPlanning: 'Pointing',
    Talking: 'Talking',
    HandingOff: 'Walking',
    WaitingApproval: 'Waving',
    Celebrating: 'Victory',
    CoffeeBreak: 'Drinking',
  },
};
