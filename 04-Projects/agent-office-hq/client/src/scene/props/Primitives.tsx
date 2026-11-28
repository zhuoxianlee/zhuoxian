import type { ReactNode } from 'react';
import { flat } from '../materials';

type V3 = [number, number, number];

/** Box whose *bottom* sits at p[1] (so every prop can be authored from Y = 0 up). */
export function Box({ p, s, c, r, rough, metal, shadow = true }: { p: V3; s: V3; c: string; r?: V3; rough?: number; metal?: number; shadow?: boolean }) {
  return (
    <mesh position={[p[0], p[1] + s[1] / 2, p[2]]} rotation={r} material={flat(c, { rough, metal })} castShadow={shadow} receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  );
}

/** Low-poly cylinder (default 7 facets) with bottom at p[1]. */
export function Cyl({ p, rt, rb, h, c, seg = 7, r, metal, shadow = true }: { p: V3; rt: number; rb: number; h: number; c: string; seg?: number; r?: V3; metal?: number; shadow?: boolean }) {
  return (
    <mesh position={[p[0], p[1] + h / 2, p[2]]} rotation={r} material={flat(c, { metal, rough: metal ? 0.35 : 0.8 })} castShadow={shadow} receiveShadow>
      <cylinderGeometry args={[rt, rb, h, seg]} />
    </mesh>
  );
}

export function Ico({ p, rad, c, detail = 0, s }: { p: V3; rad: number; c: string; detail?: number; s?: V3 }) {
  return (
    <mesh position={p} scale={s} material={flat(c)} castShadow receiveShadow>
      <icosahedronGeometry args={[rad, detail]} />
    </mesh>
  );
}

export function At({ x, z, rot = 0, y = 0, children }: { x: number; z: number; rot?: number; y?: number; children: ReactNode }) {
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      {children}
    </group>
  );
}
