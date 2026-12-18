import { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useOffice } from '../store/useOffice';
import { SPOTS } from '../world/layout';
import { findPath } from '../world/nav';
import { runtime, type Runtime } from '../sim/runtime';
import { notifyArrived } from '../sim/director';
import type { AnimState } from '../types';
import { CharacterBody, type Rig } from './CharacterBody';
import { computePose, STANDING_ONLY, type Pose } from './pose';
import { AgentBadge, SpeechBubble } from '../hud/AgentBadge';
import { CHARACTER_MODEL } from '../assets/modelRegistry';
import { GlbCharacter } from '../assets/GlbCharacter';

const SPEED = { walk: 1.35, run: 3.1, handoff: 1.5 } as const;
const CYCLE = { walk: 1.3, run: 2.2, handoff: 1.3 } as const;
const MAX_DT = 1 / 20;

function dampAngle(a: number, b: number, lambda: number, dt: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-lambda * dt));
}

function initRuntime(id: string): Runtime | undefined {
  const a = useOffice.getState().agents[id];
  if (!a) return;
  const spot = SPOTS[a.goal.spotId];
  if (a.spawn || !spot) {
    const [x, z] = a.spawn ?? [0, 8.5];
    return { x, z, yaw: Math.PI, path: [], goalSeq: -1, sit: 0, phase: 0, speed: 0, moving: false, state: 'Idle', stateTime: 0, age: 0 };
  }
  // already at home: place directly in final pose
  const [x, z] = spot.seat ? spot.stand ?? [spot.x, spot.z] : [spot.x, spot.z];
  return {
    x, z, yaw: spot.yaw, path: [], goalSeq: a.goal.seq, sit: spot.seat ? 1 : 0, seatId: spot.seat ? spot.id : undefined,
    phase: 0, speed: 0, moving: false, state: a.goal.arrive, stateTime: 0, age: 10,
  };
}

export function AgentActor({ id }: { id: string }) {
  const look = useOffice((s) => s.agents[id]?.look);
  const color = useOffice((s) => s.agents[id]?.color ?? '#94a3b8');
  const selected = useOffice((s) => s.selectedId === id);
  const root = useRef<THREE.Group>(null);
  const rig = useRef<Rig>(null);
  const badge = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const selRing = useRef<THREE.Mesh>(null);
  const cur = useRef<Pose | null>(null);
  const seed = useMemo(() => [...id].reduce((s, c) => s + c.charCodeAt(0), 0) % 17, [id]);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f59e0b', transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), []);
  const selMat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), [color]);
  const pending = useRef(false);

  useFrame(({ clock }, delta) => {
    const st = useOffice.getState();
    const a = st.agents[id];
    if (!a || !root.current) return;
    const dt = Math.min(delta, MAX_DT);
    let rt = runtime.get(id);
    if (!rt) {
      rt = initRuntime(id);
      if (!rt) return;
      runtime.set(id, rt);
    }
    rt.age += dt;
    const spot = SPOTS[a.goal.spotId] ?? SPOTS.exit;
    const dest: [number, number] = spot.seat ? spot.stand ?? [spot.x, spot.z] : [spot.x, spot.z];

    // ── new goal → stand up first (if seated), then A* path ────────────
    if (rt.goalSeq !== a.goal.seq) {
      rt.goalSeq = a.goal.seq;
      rt.path = [];
      pending.current = true;
    }
    if (pending.current && rt.sit <= 0.02) {
      pending.current = false;
      rt.sit = 0;
      rt.seatId = undefined;
      const near = Math.hypot(rt.x - dest[0], rt.z - dest[1]) < 0.05;
      rt.path = near ? [] : findPath(rt.x, rt.z, dest[0], dest[1]);
      rt.moving = rt.path.length > 0;
      if (!rt.moving) {
        if (spot.seat) rt.seatId = spot.id;
        notifyArrived(id, a.goal.seq);
      }
    }

    // ── locomotion along the path ───────────────────────────────────────
    const mode = a.goal.mode;
    if (rt.moving && rt.path.length) {
      // locomotion uses real elapsed time (≤ 0.5 s) so walking speed stays correct even at low FPS;
      // the pose blend below stays delta-clamped for smooth animation.
      const speed = SPEED[mode];
      rt.speed = speed;
      let budget = speed * Math.min(delta, 0.5);
      let dirX = 0;
      let dirZ = 0;
      while (budget > 0 && rt.path.length) {
        const [tx, tz] = rt.path[0];
        const dx = tx - rt.x;
        const dz = tz - rt.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.01) {
          dirX = dx;
          dirZ = dz;
        }
        if (dist <= budget) {
          rt.x = tx;
          rt.z = tz;
          budget -= dist;
          rt.path.shift();
        } else {
          rt.x += (dx / dist) * budget;
          rt.z += (dz / dist) * budget;
          budget = 0;
        }
      }
      if (dirX || dirZ) rt.yaw = dampAngle(rt.yaw, Math.atan2(dirX, dirZ), 9, dt);
      rt.phase += dt * speed * ((Math.PI * 2) / CYCLE[mode]);
      if (!rt.path.length) {
        rt.moving = false;
        if (spot.seat) rt.seatId = spot.id;
        notifyArrived(id, a.goal.seq);
      }
    } else {
      rt.speed = 0;
      if (!pending.current) rt.yaw = dampAngle(rt.yaw, spot.yaw, 7, dt);
    }

    // ── state resolution ───────────────────────────────────────────────
    let state: AnimState;
    if (rt.moving) state = mode === 'run' ? 'Running' : mode === 'handoff' ? 'HandingOff' : 'Walking';
    else state = a.override ?? a.goal.arrive;
    if (state !== rt.state) {
      rt.state = state;
      rt.stateTime = 0;
      st.reportState(id, state);
    } else rt.stateTime += dt;

    // ── sit / stand blending at seats ──────────────────────────────────
    const seat = rt.seatId ? SPOTS[rt.seatId] : undefined;
    const sitTarget = seat && !pending.current && !rt.moving && !STANDING_ONLY.has(state) ? 1 : 0;
    rt.sit = THREE.MathUtils.clamp(rt.sit + Math.sign(sitTarget - rt.sit) * dt * 2.6, 0, 1);

    // root position: lerp stand-point → seat while sitting down / standing up
    let px = rt.x;
    let pz = rt.z;
    if (seat) {
      const e = rt.sit * rt.sit * (3 - 2 * rt.sit);
      const [sx, sz] = seat.stand ?? [seat.x, seat.z];
      px = sx + (seat.x - sx) * e;
      pz = sz + (seat.z - sz) * e;
    }
    root.current.position.set(px, 0, pz);
    root.current.rotation.y = rt.yaw;

    // ── pose (damped toward target for smooth state transitions) ───────
    const target = computePose(state, clock.elapsedTime, rt.phase, rt.sit, rt.stateTime, seed);
    if (!cur.current) cur.current = { ...target };
    const k = 1 - Math.exp(-(rt.moving ? 22 : 11) * dt);
    const p = cur.current;
    for (const key of Object.keys(target) as (keyof Pose)[]) p[key] += (target[key] - p[key]) * k;
    const r = rig.current;
    if (r?.hips) {
      r.hips.position.y = p.hipsY;
      r.hips.rotation.x = p.hipsRx;
      r.torso.rotation.set(p.torsoX, p.torsoY, p.torsoZ);
      r.head.rotation.set(p.headX, p.headY, 0);
      r.lSh.rotation.set(p.lShX, 0, p.lShZ);
      r.rSh.rotation.set(p.rShX, 0, p.rShZ);
      r.lEl.rotation.x = p.lEl;
      r.rEl.rotation.x = p.rEl;
      r.lHip.rotation.set(p.lHipX, 0, p.lHipZ);
      r.rHip.rotation.set(p.rHipX, 0, p.rHipZ);
      r.lKn.rotation.x = p.lKn;
      r.rKn.rotation.x = p.rKn;
      r.mug.visible = state === 'CoffeeBreak';
      r.folder.visible = state === 'HandingOff';
      r.marker.visible = state === 'WhiteboardPlanning';
    }
    if (badge.current) badge.current.position.y = 2.15 - rt.sit * 0.42;
    if (ring.current) {
      const on = state === 'WaitingApproval';
      ring.current.visible = on;
      if (on) {
        const pulse = 1 + Math.sin(clock.elapsedTime * 5) * 0.12;
        ring.current.scale.setScalar(pulse);
        ringMat.opacity = 0.55 + Math.sin(clock.elapsedTime * 5) * 0.3;
      }
    }
    if (selRing.current) selRing.current.visible = selected;
    // spawn fade-in (scale pop)
    const sc = Math.min(1, 0.6 + rt.age * 1.6);
    root.current.scale.setScalar(sc);
  });

  if (!look) return null;

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    const s = useOffice.getState();
    s.select(id);
    const rt = runtime.get(id);
    if (rt && s.camera === 'director') s.flyTo(rt.x, rt.z, 7, 0.8);
  };

  return (
    <group ref={root} onClick={onClick}>
      {CHARACTER_MODEL.enabled ? (
        <GlbCharacter id={id} color={color} fallback={<CharacterBody ref={rig} look={look} color={color} />} />
      ) : (
        <CharacterBody ref={rig} look={look} color={color} />
      )}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} material={ringMat} visible={false}>
        <ringGeometry args={[0.42, 0.55, 24]} />
      </mesh>
      <mesh ref={selRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} material={selMat} visible={false}>
        <ringGeometry args={[0.34, 0.4, 24]} />
      </mesh>
      {/* invisible fat hit-box so agents are easy to click */}
      <mesh position={[0, 0.9, 0]} visible={false}>
        <boxGeometry args={[0.6, 1.8, 0.6]} />
      </mesh>
      <group ref={badge} position={[0, 2.15, 0]}>
        <Html center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <AgentBadge id={id} />
        </Html>
        <Html center position={[0, 0.42, 0]} zIndexRange={[30, 10]} style={{ pointerEvents: 'none' }}>
          <SpeechBubble id={id} />
        </Html>
      </group>
    </group>
  );
}
