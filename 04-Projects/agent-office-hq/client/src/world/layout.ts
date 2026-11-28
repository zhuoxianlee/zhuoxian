import type { RoomId } from '../types';

/** 36 × 18 grid of 1 m cells. World x ∈ [-12, 24], z ∈ [-9, 9]; floor top at y = 0. */
export const GRID_W = 36;
export const GRID_H = 18;
export const X0 = -12;
export const Z0 = -9;
export const WALL_H = 3;
export const GLASS_H = 2.6;

export interface Room {
  id: RoomId;
  /** unique key (several routine offices share the id 'wing') */
  key: string;
  name: string;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floor: string;
}

export const ROOMS: Room[] = [
  { id: 'lead', key: 'lead', name: 'Integrator Office', x0: -12, x1: -6, z0: -9, z1: -2, floor: '#b89a74' },
  { id: 'bullpen', key: 'bullpen', name: 'Council Bullpen', x0: -6, x1: 6, z0: -9, z1: -2, floor: '#7f93a8' },
  { id: 'qa', key: 'qa', name: 'Document & QA Lab', x0: 6, x1: 12, z0: -9, z1: -2, floor: '#a9bcb6' },
  { id: 'hall', key: 'hall', name: 'Hallway', x0: -12, x1: 24, z0: -2, z1: 1, floor: '#d8d2c8' },
  { id: 'conference', key: 'conference', name: 'Council Chamber', x0: -12, x1: -3, z0: 1, z1: 9, floor: '#9c8f86' },
  { id: 'atrium', key: 'atrium', name: 'Atrium', x0: -3, x1: 3, z0: 1, z1: 9, floor: '#cfc8bc' },
  { id: 'lounge', key: 'lounge', name: 'Break & Espresso Lounge', x0: 3, x1: 12, z0: 1, z1: 9, floor: '#c49a6c' },
];

/** Routine Wing: six private offices, one per routine agent (north row k = 0..2, south row k = 3..5). */
export const WING_OFFICES = [0, 1, 2, 3, 4, 5].map((k) => {
  const col = k % 3;
  const north = k < 3;
  const x0 = 12 + col * 4;
  return { k, x0, x1: x0 + 4, z0: north ? -9 : 1, z1: north ? -2 : 9, north };
});
const WING_FLOORS = ['#9fb3a6', '#a7a3bf', '#bfae95', '#94afbf', '#b9a0a8', '#a9b98f'];
for (const o of WING_OFFICES) {
  ROOMS.push({ id: 'wing', key: `wing-${o.k}`, name: `Routine Office ${o.k + 1}`, x0: o.x0, x1: o.x1, z0: o.z0, z1: o.z1, floor: WING_FLOORS[o.k] });
}

/** axis 'z': a wall on the line z = at running along x from → to. axis 'x': line x = at along z. */
export interface Partition {
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  doors: [number, number][];
}

export const PARTITIONS: Partition[] = [
  { axis: 'z', at: -2, from: -12, to: 12, doors: [[-10, -8], [-4, -2], [2, 4], [8, 10]] },
  { axis: 'x', at: -6, from: -9, to: -2, doors: [] },
  { axis: 'x', at: 6, from: -9, to: -2, doors: [] },
  { axis: 'z', at: 1, from: -12, to: -3, doors: [[-6, -4]] },
  { axis: 'z', at: 1, from: 3, to: 12, doors: [[5, 7]] },
  { axis: 'x', at: -3, from: 1, to: 9, doors: [[4, 6]] },
  { axis: 'x', at: 3, from: 1, to: 9, doors: [[4, 6]] },
  // Routine Wing
  { axis: 'x', at: 12, from: -9, to: -2, doors: [] },
  { axis: 'x', at: 12, from: 1, to: 9, doors: [] },
  { axis: 'z', at: -2, from: 12, to: 24, doors: [[12, 14], [16, 18], [20, 22]] },
  { axis: 'z', at: 1, from: 12, to: 24, doors: [[12, 14], [16, 18], [20, 22]] },
  { axis: 'x', at: 16, from: -9, to: -2, doors: [] },
  { axis: 'x', at: 20, from: -9, to: -2, doors: [] },
  { axis: 'x', at: 16, from: 1, to: 9, doors: [] },
  { axis: 'x', at: 20, from: 1, to: 9, doors: [] },
];

export type FurnitureKind =
  | 'execDesk' | 'podDesk' | 'qaDesk' | 'meetingTable' | 'counter' | 'cooler' | 'couch'
  | 'coffeeTable' | 'plant' | 'tree' | 'planter' | 'rack' | 'bookshelf' | 'printer';

export interface Furniture {
  id: string;
  kind: FurnitureKind;
  x: number;
  z: number;
  /** rotation about Y; 0 = "front" faces +z */
  rot: number;
  w: number; // footprint along x (after rotation)
  d: number; // footprint along z (after rotation)
  /** L-desk return at the end of the desk in this x direction, reaching toward the chair side */
  wing?: -1 | 1;
  blocks?: boolean;
}

const furniture: Furniture[] = [];
const add = (f: Furniture) => furniture.push({ blocks: true, ...f });

// ── Lead office ───────────────────────────────────────────────
add({ id: 'exec-desk', kind: 'execDesk', x: -9, z: -6.5, rot: 0, w: 2.2, d: 0.9 });
add({ id: 'lead-shelf', kind: 'bookshelf', x: -6.6, z: -6.8, rot: -Math.PI / 2, w: 0.5, d: 1.8 });
add({ id: 'lead-plant-1', kind: 'plant', x: -11.45, z: -8.45, rot: 0, w: 0.6, d: 0.6 });
add({ id: 'lead-plant-2', kind: 'plant', x: -6.6, z: -8.45, rot: 0, w: 0.6, d: 0.6 });

// ── Bullpen pods (back-to-back L-desks) ───────────────────────
export const POD_CENTERS = { backend: -3, frontend: 3 } as const;
for (const [pod, cx] of Object.entries(POD_CENTERS)) {
  add({ id: `${pod}-n1`, kind: 'podDesk', x: cx - 1, z: -6.5, rot: Math.PI, w: 2, d: 1, wing: -1 });
  add({ id: `${pod}-n2`, kind: 'podDesk', x: cx + 1, z: -6.5, rot: Math.PI, w: 2, d: 1, wing: 1 });
  add({ id: `${pod}-s1`, kind: 'podDesk', x: cx - 1, z: -5.5, rot: 0, w: 2, d: 1, wing: -1 });
  add({ id: `${pod}-s2`, kind: 'podDesk', x: cx + 1, z: -5.5, rot: 0, w: 2, d: 1, wing: 1 });
}
add({ id: 'bp-plant-1', kind: 'tree', x: -5.5, z: -8.5, rot: 0, w: 0.7, d: 0.7 });
add({ id: 'bp-plant-2', kind: 'tree', x: 5.5, z: -8.5, rot: 0, w: 0.7, d: 0.7 });
add({ id: 'bp-printer', kind: 'printer', x: 0, z: -2.42, rot: Math.PI, w: 0.9, d: 0.6 });

// ── QA lab ────────────────────────────────────────────────────
add({ id: 'qa-desk-a', kind: 'qaDesk', x: 8, z: -5.5, rot: 0, w: 2, d: 1 });
add({ id: 'qa-desk-b', kind: 'qaDesk', x: 11, z: -5.5, rot: 0, w: 2, d: 1 });
add({ id: 'qa-rack', kind: 'rack', x: 11.5, z: -8.5, rot: 0, w: 0.8, d: 0.8 });
add({ id: 'qa-plant', kind: 'plant', x: 6.5, z: -8.5, rot: 0, w: 0.6, d: 0.6 });

// ── Conference ────────────────────────────────────────────────
add({ id: 'meeting-table', kind: 'meetingTable', x: -7.5, z: 5, rot: 0, w: 5, d: 1.8 });
add({ id: 'conf-plant-1', kind: 'plant', x: -11.45, z: 1.55, rot: 0, w: 0.6, d: 0.6 });
add({ id: 'conf-plant-2', kind: 'plant', x: -11.45, z: 8.45, rot: 0, w: 0.6, d: 0.6 });
add({ id: 'conf-plant-3', kind: 'plant', x: -3.55, z: 8.45, rot: 0, w: 0.6, d: 0.6 });

// ── Atrium & hall ─────────────────────────────────────────────
add({ id: 'atrium-planter', kind: 'planter', x: 0, z: 4.8, rot: 0, w: 1.3, d: 1.3 });
add({ id: 'hall-plant-1', kind: 'tree', x: -11.5, z: -1.5, rot: 0, w: 0.6, d: 0.6 });
add({ id: 'hall-plant-2', kind: 'tree', x: 11.5, z: 0.5, rot: 0, w: 0.6, d: 0.6 });

// ── Lounge ────────────────────────────────────────────────────
add({ id: 'counter', kind: 'counter', x: 10, z: 1.38, rot: 0, w: 4, d: 0.75 });
add({ id: 'cooler', kind: 'cooler', x: 7.45, z: 1.4, rot: 0, w: 0.5, d: 0.5 });
add({ id: 'couch-a', kind: 'couch', x: 5.2, z: 7.85, rot: Math.PI, w: 2.4, d: 0.9 });
add({ id: 'couch-b', kind: 'couch', x: 9.6, z: 7.85, rot: Math.PI, w: 2.4, d: 0.9 });
add({ id: 'couch-c', kind: 'couch', x: 11.55, z: 4.6, rot: -Math.PI / 2, w: 0.9, d: 2.4 });
add({ id: 'coffee-table', kind: 'coffeeTable', x: 5.2, z: 5.35, rot: 0, w: 1.4, d: 0.7 });
add({ id: 'lounge-tree-1', kind: 'tree', x: 3.55, z: 8.45, rot: 0, w: 0.6, d: 0.6 });
add({ id: 'lounge-tree-2', kind: 'tree', x: 11.5, z: 8.5, rot: 0, w: 0.6, d: 0.6 });
add({ id: 'lounge-tree-3', kind: 'tree', x: 3.55, z: 1.55, rot: 0, w: 0.6, d: 0.6 });

// ── Routine Wing offices ──────────────────────────────────────
for (const o of WING_OFFICES) {
  const cx = o.x0 + 2;
  const dz = o.north ? -6.5 : 5.5;
  add({ id: `wing-desk-${o.k}`, kind: 'podDesk', x: cx, z: dz, rot: 0, w: 2, d: 1 });
  add({ id: `wing-plant-${o.k}`, kind: 'plant', x: o.x1 - 0.45, z: o.north ? -8.5 : 8.5, rot: 0, w: 0.6, d: 0.6 });
  add({ id: `wing-shelf-${o.k}`, kind: 'bookshelf', x: o.x0 + 0.35, z: o.north ? -7 : 7, rot: Math.PI / 2, w: 0.5, d: 1.8 });
}

export const FURNITURE = furniture;

// ── Spots (where agents stand / sit) ─────────────────────────
export type SpotGroup =
  | 'station' | 'lounge' | 'conference' | 'visitor' | 'whiteboard' | 'presenter' | 'standing' | 'spawn' | 'exit';

export interface Spot {
  id: string;
  group: SpotGroup;
  room: RoomId;
  x: number;
  z: number;
  /** facing direction; forward = (sin yaw, cos yaw) */
  yaw: number;
  /** seat height if this is a seat */
  seat?: number;
  /** where to stand before sitting down (defaults to behind the seat) */
  stand?: [number, number];
  dept?: RoleKeyDept;
  label?: string;
}
export type RoleKeyDept = 'lead' | 'backend' | 'frontend' | 'qa' | 'research' | 'routine' | 'any';

const N = Math.PI; // facing -z
const S = 0; // facing +z
const E = Math.PI / 2; // facing +x
const W = -Math.PI / 2; // facing -x

const spots: Spot[] = [];
const seat = (s: Omit<Spot, 'seat'> & { seat?: number }, h = 0.47) => {
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  spots.push({ seat: h, stand: s.stand ?? [s.x - fx * 0.42, s.z - fz * 0.42], ...s });
};

// Stations
seat({ id: 'st-lead', group: 'station', room: 'lead', dept: 'lead', x: -9, z: -5.5, yaw: N, label: 'Lead desk' });
const podDept: Record<string, [RoleKeyDept, RoleKeyDept, RoleKeyDept, RoleKeyDept]> = {
  backend: ['research', 'any', 'backend', 'backend'],
  frontend: ['any', 'any', 'frontend', 'frontend'],
};
for (const [pod, cx] of Object.entries(POD_CENTERS)) {
  const d = podDept[pod];
  seat({ id: `st-${pod}-n1`, group: 'station', room: 'bullpen', dept: d[0], x: cx - 1, z: -7.45, yaw: S, label: `${pod} pod N1` });
  seat({ id: `st-${pod}-n2`, group: 'station', room: 'bullpen', dept: d[1], x: cx + 1, z: -7.45, yaw: S, stand: [cx + 0.95, -7.87], label: `${pod} pod N2` });
  seat({ id: `st-${pod}-s1`, group: 'station', room: 'bullpen', dept: d[2], x: cx - 1, z: -4.55, yaw: N, label: `${pod} pod S1` });
  seat({ id: `st-${pod}-s2`, group: 'station', room: 'bullpen', dept: d[3], x: cx + 1, z: -4.55, yaw: N, stand: [cx + 0.95, -4.13], label: `${pod} pod S2` });
}
seat({ id: 'st-qa-a', group: 'station', room: 'qa', dept: 'qa', x: 8, z: -4.55, yaw: N, label: 'QA test station A' });
seat({ id: 'st-qa-b', group: 'station', room: 'qa', dept: 'qa', x: 11, z: -4.55, yaw: N, label: 'QA test station B' });

for (const o of WING_OFFICES) {
  seat({ id: `st-wing-${o.k}`, group: 'station', room: 'wing', dept: 'routine', x: o.x0 + 2, z: o.north ? -5.55 : 6.45, yaw: N, label: `Routine Office ${o.k + 1}` });
}

// Lead office extras
spots.push({ id: 'whiteboard', group: 'whiteboard', room: 'lead', x: -10.95, z: -4.6, yaw: W, label: 'Kanban whiteboard' });
for (const [i, x] of [-10.2, -8.95, -7.7].entries()) {
  spots.push({ id: `visitor-${i}`, group: 'visitor', room: 'lead', x, z: -3.95, yaw: Math.atan2(-9 - x, -5.5 + 3.95), label: 'Lead desk (visitor)' });
}

// Conference
for (const [i, x] of [-9.5, -7.5, -5.5].entries()) {
  seat({ id: `conf-n${i + 1}`, group: 'conference', room: 'conference', x, z: 3.55, yaw: S, label: 'Meeting table' });
  seat({ id: `conf-s${i + 1}`, group: 'conference', room: 'conference', x, z: 6.45, yaw: N, label: 'Meeting table' });
}
spots.push({ id: 'presenter', group: 'presenter', room: 'conference', x: -10.7, z: 4.95, yaw: E, label: 'Presentation screen' });
spots.push({ id: 'conf-stand-1', group: 'standing', room: 'conference', x: -4.35, z: 4.4, yaw: W, label: 'Meeting table (standing)' });
spots.push({ id: 'conf-stand-2', group: 'standing', room: 'conference', x: -4.35, z: 5.6, yaw: W, label: 'Meeting table (standing)' });

// Lounge
spots.push({ id: 'lounge-espresso', group: 'lounge', room: 'lounge', x: 9.2, z: 2.35, yaw: N, label: 'Espresso machine' });
spots.push({ id: 'lounge-counter', group: 'lounge', room: 'lounge', x: 10.7, z: 2.35, yaw: N, label: 'Kitchen counter' });
spots.push({ id: 'lounge-cooler', group: 'lounge', room: 'lounge', x: 7.45, z: 2.3, yaw: N, label: 'Water cooler' });
for (const [i, x] of [4.6, 5.8].entries()) {
  seat({ id: `lounge-couch-a${i}`, group: 'lounge', room: 'lounge', x, z: 7.7, yaw: N, stand: [x, 6.75], label: 'Couch' }, 0.44);
}
for (const [i, x] of [9.0, 10.2].entries()) {
  seat({ id: `lounge-couch-b${i}`, group: 'lounge', room: 'lounge', x, z: 7.7, yaw: N, stand: [x, 6.75], label: 'Couch' }, 0.44);
}
for (const [i, z] of [4.0, 5.2].entries()) {
  seat({ id: `lounge-couch-c${i}`, group: 'lounge', room: 'lounge', x: 11.4, z, yaw: W, stand: [10.45, z], label: 'Couch' }, 0.44);
}
spots.push({ id: 'lounge-stand-0', group: 'lounge', room: 'lounge', x: 6.5, z: 3.8, yaw: Math.PI * 0.75, label: 'Lounge' });
spots.push({ id: 'lounge-stand-1', group: 'lounge', room: 'lounge', x: 7.6, z: 4.6, yaw: -Math.PI * 0.6, label: 'Lounge' });
spots.push({ id: 'lounge-stand-2', group: 'lounge', room: 'lounge', x: 8.6, z: 3.6, yaw: -Math.PI * 0.8, label: 'Lounge' });
spots.push({ id: 'lounge-stand-3', group: 'lounge', room: 'lounge', x: 5.4, z: 3.3, yaw: Math.PI * 0.6, label: 'Lounge' });

spots.push({ id: 'spawn-lounge', group: 'spawn', room: 'lounge', x: 7.5, z: 5.6, yaw: N });
spots.push({ id: 'exit', group: 'exit', room: 'atrium', x: 0, z: 8.6, yaw: S });

export const SPOTS: Record<string, Spot> = Object.fromEntries(spots.map((s) => [s.id, s]));
export const SPOT_LIST = spots;
export const STATIONS = spots.filter((s) => s.group === 'station');

// Wall-mounted screens (for rendering + labels)
export const SCREENS = {
  strategy: { x: -9, z: -8.94, rot: 0, w: 2.0, h: 1.1, y: 1.75 },
  kanban: { x: -11.94, z: -5.1, rot: Math.PI / 2, w: 3.0, h: 1.4, y: 1.55 },
  qaBoard: { x: 8.8, z: -8.94, rot: 0, w: 3.6, h: 1.5, y: 1.8 },
  presentation: { x: -11.94, z: 5, rot: Math.PI / 2, w: 3.0, h: 1.6, y: 1.65 },
} as const;

/** One status screen per routine office: north offices on the outer wall, south offices on the glass facing the desk. */
export const WING_SCREENS = WING_OFFICES.map((o) => ({
  k: o.k,
  x: o.north ? o.x0 + 2 : o.x0 + 3,
  z: o.north ? -8.94 : 1.06,
  rot: 0,
  w: o.north ? 2.2 : 1.6,
  h: o.north ? 1.2 : 1.0,
  y: o.north ? 1.75 : 1.6,
}));

export function roomAt(x: number, z: number): Room | undefined {
  return ROOMS.find((r) => x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1);
}
