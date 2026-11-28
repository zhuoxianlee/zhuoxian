import { useMemo } from 'react';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { FURNITURE, PARTITIONS, ROOMS, SPOT_LIST, GLASS_H, WALL_H, GRID_W, GRID_H, X0, Z0, type Furniture } from '../world/layout';
import { useOffice } from '../store/useOffice';
import { ALU, decal, flat, glass } from './materials';
import {
  Bookshelf, Cooler, CoffeeTable, Couch, Counter, ExecDesk, MeetingChair, MeetingTable, OfficeChair,
  Plant, Planter, PodDesk, Printer, QaDesk, Rack, Tree,
} from './props/Furniture';
import { KanbanBoard, PresentationScreen, QaBoard, StrategyScreen, WingScreens } from './props/WallScreens';
import { GlbProp } from '../assets/GlbProp';

const T = 0.2; // outer wall thickness

function Floors() {
  const selectRoom = useOffice((s) => s.selectRoom);
  const flyTo = useOffice((s) => s.flyTo);
  const camera = useOffice((s) => s.camera);
  return (
    <group>
      {/* base slab, top at -0.02 so it never z-fights the floor planes at y = 0 */}
      <mesh position={[X0 + GRID_W / 2 - 0.14, -0.17, Z0 + GRID_H / 2 - 0.14]} material={flat('#3b3f46')} receiveShadow>
        <boxGeometry args={[GRID_W + 0.52, 0.3, GRID_H + 0.52]} />
      </mesh>
      {ROOMS.map((r) => (
        <mesh
          key={r.key}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[(r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2]}
          material={flat(r.floor, { rough: 0.95 })}
          receiveShadow
          onClick={(e: ThreeEvent<MouseEvent>) => {
            if (camera !== 'director' || e.delta > 6) return;
            e.stopPropagation();
            selectRoom(r.id);
            flyTo((r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2, Math.max(r.x1 - r.x0, r.z1 - r.z0) * 1.15 + 4);
          }}
        >
          <planeGeometry args={[r.x1 - r.x0, r.z1 - r.z0]} />
        </mesh>
      ))}
      {/* rugs (decals, lifted + polygon offset) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5.2, 0.006, 6.0]} material={decal('#7c5cbf', 0.9)} receiveShadow>
        <planeGeometry args={[3.2, 2.6]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-7.5, 0.006, 5]} material={decal('#5f6f8a', 0.85)} receiveShadow>
        <planeGeometry args={[6.6, 3.6]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-9, 0.006, -5.6]} material={decal('#8b6b4a', 0.8)} receiveShadow>
        <planeGeometry args={[3.2, 2.2]} />
      </mesh>
      {/* cutaway edge trim (outside the floor rectangle → no overlap) */}
      <mesh position={[X0 + GRID_W / 2, -0.13, Z0 + GRID_H + 0.06]} material={flat('#e5e7eb')}>
        <boxGeometry args={[GRID_W, 0.32, 0.12]} />
      </mesh>
      <mesh position={[X0 + GRID_W + 0.06, -0.13, 0]} material={flat('#e5e7eb')}>
        <boxGeometry args={[0.12, 0.32, GRID_H + 0.24]} />
      </mesh>
      <RoomLabels />
    </group>
  );
}

function RoomLabels() {
  const labels = useMemo(
    () =>
      ROOMS.filter((r) => r.id !== 'hall' && r.id !== 'atrium' && r.id !== 'wing').map((r) => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 64;
        const ctx = c.getContext('2d')!;
        ctx.font = 'bold 30px sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.textAlign = 'center';
        ctx.fillText(r.name.toUpperCase(), 256, 42);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
        return { r, mat };
      }),
    [],
  );
  return (
    <>
      {labels.map(({ r, mat }) => (
        <mesh key={r.key} rotation={[-Math.PI / 2, 0, 0]} position={[(r.x0 + r.x1) / 2, 0.008, r.z1 - 0.35]} material={mat}>
          <planeGeometry args={[4, 0.5]} />
        </mesh>
      ))}
    </>
  );
}

/** Outer solid wall with window openings; axis 'z' = wall along x at z = at. */
function OuterWall({ axis, at, from, to, windows }: { axis: 'x' | 'z'; at: number; from: number; to: number; windows: [number, number][] }) {
  const pieces: { a0: number; a1: number; y0: number; y1: number; kind: 'wall' | 'glass' | 'frame' }[] = [];
  pieces.push({ a0: from, a1: to, y0: 0, y1: 0.9, kind: 'wall' });
  pieces.push({ a0: from, a1: to, y0: 2.35, y1: WALL_H, kind: 'wall' });
  let cur = from;
  for (const [w0, w1] of windows) {
    if (w0 > cur) pieces.push({ a0: cur, a1: w0, y0: 0.9, y1: 2.35, kind: 'wall' });
    pieces.push({ a0: w0, a1: w1, y0: 0.9, y1: 2.35, kind: 'glass' });
    pieces.push({ a0: w0, a1: w1, y0: 0.9, y1: 0.95, kind: 'frame' });
    const mid = (w0 + w1) / 2;
    pieces.push({ a0: mid - 0.03, a1: mid + 0.03, y0: 0.95, y1: 2.35, kind: 'frame' });
    cur = w1;
  }
  if (cur < to) pieces.push({ a0: cur, a1: to, y0: 0.9, y1: 2.35, kind: 'wall' });
  return (
    <group>
      {pieces.map((p, i) => {
        const len = p.a1 - p.a0;
        const mid = (p.a0 + p.a1) / 2;
        const th = p.kind === 'glass' ? 0.04 : p.kind === 'frame' ? T + 0.02 : T;
        const pos: [number, number, number] = axis === 'z' ? [mid, (p.y0 + p.y1) / 2, at] : [at, (p.y0 + p.y1) / 2, mid];
        const size: [number, number, number] = axis === 'z' ? [len, p.y1 - p.y0, th] : [th, p.y1 - p.y0, len];
        const m = p.kind === 'glass' ? glass('#a5d8f3', 0.28) : p.kind === 'frame' ? flat(ALU, { metal: 0.5, rough: 0.4 }) : flat('#ece7df');
        return (
          <mesh key={i} position={pos} material={m} castShadow={p.kind === 'wall'} receiveShadow>
            <boxGeometry args={size} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Aluminum-framed glass partition with open doorways. */
function GlassPartition({ axis, at, from, to, doors }: (typeof PARTITIONS)[number]) {
  const segs: [number, number][] = [];
  let cur = from;
  for (const [d0, d1] of [...doors].sort((a, b) => a[0] - b[0])) {
    if (d0 > cur) segs.push([cur, d0]);
    cur = d1;
  }
  if (cur < to) segs.push([cur, to]);
  const place = (a: number, len: number, y0: number, h: number, th: number) => ({
    position: (axis === 'z' ? [a, y0 + h / 2, at] : [at, y0 + h / 2, a]) as [number, number, number],
    size: (axis === 'z' ? [len, h, th] : [th, h, len]) as [number, number, number],
  });
  const alu = flat(ALU, { metal: 0.55, rough: 0.35 });
  const items: { position: [number, number, number]; size: [number, number, number]; m: THREE.Material; shadow?: boolean }[] = [];
  for (const [a0, a1] of segs) {
    const len = a1 - a0;
    const mid = (a0 + a1) / 2;
    items.push({ ...place(mid, len, 0.06, GLASS_H - 0.1, 0.025), m: glass() });
    items.push({ ...place(mid, len, 0, 0.06, 0.07), m: alu, shadow: true });
    items.push({ ...place(mid, len, GLASS_H - 0.05, 0.06, 0.07), m: alu, shadow: true });
    items.push({ ...place(mid, len, 1.02, 0.08, 0.03), m: glass('#ffffff', 0.45) });
    const n = Math.max(1, Math.round(len / 1.8));
    for (let k = 0; k <= n; k++) items.push({ ...place(a0 + (len * k) / n, 0.06, 0, GLASS_H, 0.07), m: alu, shadow: true });
  }
  for (const [d0, d1] of doors) {
    const len = d1 - d0;
    const mid = (d0 + d1) / 2;
    items.push({ ...place(mid, len, 2.15, 0.07, 0.08), m: alu, shadow: true });
    items.push({ ...place(mid, len, 2.22, GLASS_H - 2.27, 0.025), m: glass() });
    items.push({ ...place(mid, len, GLASS_H - 0.05, 0.06, 0.07), m: alu });
  }
  return (
    <group>
      {items.map((it, i) => (
        <mesh key={i} position={it.position} material={it.m} castShadow={it.shadow} receiveShadow={it.shadow}>
          <boxGeometry args={it.size} />
        </mesh>
      ))}
    </group>
  );
}

function FurniturePiece({ f }: { f: Furniture }) {
  const flip = Math.abs(f.rot) > 1 && Math.cos(f.rot) < 0;
  let el: JSX.Element | null = null;
  switch (f.kind) {
    case 'podDesk': el = <PodDesk w={f.w} d={f.d} wing={f.wing} stationId={f.id.startsWith('wing-desk-') ? `st-wing-${f.id.slice(10)}` : `st-${f.id}`} flip={flip} />; break;
    case 'execDesk': el = <ExecDesk stationId="st-lead" />; break;
    case 'qaDesk': el = <QaDesk stationId={f.id === 'qa-desk-a' ? 'st-qa-a' : 'st-qa-b'} />; break;
    case 'meetingTable': el = <MeetingTable />; break;
    case 'counter': el = <Counter />; break;
    case 'cooler': el = <Cooler />; break;
    case 'couch': el = <Couch />; break;
    case 'coffeeTable': el = <CoffeeTable />; break;
    case 'plant': el = <Plant />; break;
    case 'tree': el = <Tree />; break;
    case 'planter': el = <Planter />; break;
    case 'rack': el = <Rack />; break;
    case 'bookshelf': el = <Bookshelf />; break;
    case 'printer': el = <Printer />; break;
  }
  return (
    <group position={[f.x, 0, f.z]} rotation={[0, f.rot, 0]}>
      <GlbProp kind={f.kind} fallback={el} />
    </group>
  );
}

export function Office() {
  return (
    <group>
      <Floors />
      <OuterWall axis="z" at={-9 - T / 2} from={-12 - T} to={X0 + GRID_W} windows={[[-11.6, -10.3], [-7.7, -6.3], [-5.6, -0.8], [0.8, 5.6], [10.9, 11.8], [12.3, 12.75], [15.25, 16.75], [19.25, 20.75], [23.25, 23.75]]} />
      <OuterWall axis="x" at={-12 - T / 2} from={-9} to={9} windows={[[-8.7, -7.0], [-1.6, 0.6], [1.4, 3.1], [6.9, 8.6]]} />
      {PARTITIONS.map((p, i) => <GlassPartition key={i} {...p} />)}
      {FURNITURE.map((f) => <FurniturePiece key={f.id} f={f} />)}
      {SPOT_LIST.filter((s) => s.seat && (s.group === 'station' || s.group === 'conference')).map((s) => (
        <group key={s.id} position={[s.x, 0, s.z]} rotation={[0, s.yaw, 0]}>
          <GlbProp kind={s.group === 'station' ? 'officeChair' : 'meetingChair'} fallback={s.group === 'station' ? <OfficeChair color={s.room === 'lead' ? '#1f2937' : s.room === 'qa' ? '#7c2d12' : '#334155'} /> : <MeetingChair />} />
        </group>
      ))}
      <StrategyScreen />
      <KanbanBoard />
      <QaBoard />
      <PresentationScreen />
      <WingScreens />
    </group>
  );
}
