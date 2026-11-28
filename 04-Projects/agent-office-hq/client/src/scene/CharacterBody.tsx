import { forwardRef, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import type { Look } from '../types';
import { flat } from './materials';

/** Joint handles that the animation controller drives every frame. */
export interface Rig {
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  lSh: THREE.Group;
  rSh: THREE.Group;
  lEl: THREE.Group;
  rEl: THREE.Group;
  lHip: THREE.Group;
  rHip: THREE.Group;
  lKn: THREE.Group;
  rKn: THREE.Group;
  mug: THREE.Group;
  folder: THREE.Group;
  marker: THREE.Group;
}

const M = ({ p, s, c, r }: { p: [number, number, number]; s: [number, number, number]; c: string; r?: [number, number, number] }) => (
  <mesh position={p} rotation={r} material={flat(c)} castShadow>
    <boxGeometry args={s} />
  </mesh>
);
const C = ({ p, rt, rb, h, c, seg = 6, s }: { p: [number, number, number]; rt: number; rb: number; h: number; c: string; seg?: number; s?: [number, number, number] }) => (
  <mesh position={p} scale={s} material={flat(c)} castShadow>
    <cylinderGeometry args={[rt, rb, h, seg]} />
  </mesh>
);

function Hair({ look }: { look: Look }) {
  const h = look.hair;
  const cap = (sy = 0.72) => (
    <mesh position={[0, 0.17, -0.012]} scale={[1.08, sy, 1.12]} material={flat(h)} castShadow>
      <dodecahedronGeometry args={[0.135, 0]} />
    </mesh>
  );
  switch (look.hairStyle) {
    case 'bald':
      return <M p={[0, 0.1, -0.11]} s={[0.24, 0.07, 0.05]} c={h} />;
    case 'buzz':
      return cap(0.55);
    case 'short':
      return <>{cap()}<M p={[0, 0.2, 0.08]} s={[0.22, 0.06, 0.08]} c={h} r={[0.3, 0, 0]} /></>;
    case 'spiky':
      return (
        <>
          {cap(0.6)}
          {[[-0.07, 0.04], [0, 0.07], [0.07, 0.03], [-0.03, -0.05], [0.05, -0.06]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.28, z]} rotation={[z * 3, 0, -x * 4]} material={flat(h)} castShadow>
              <coneGeometry args={[0.045, 0.13, 4]} />
            </mesh>
          ))}
        </>
      );
    case 'bun':
      return (
        <>
          {cap()}
          <mesh position={[0, 0.27, -0.1]} material={flat(h)} castShadow>
            <icosahedronGeometry args={[0.07, 0]} />
          </mesh>
        </>
      );
    case 'long':
      return <>{cap()}<M p={[0, 0.0, -0.1]} s={[0.27, 0.34, 0.07]} c={h} /><M p={[-0.13, 0.06, -0.02]} s={[0.04, 0.22, 0.16]} c={h} /><M p={[0.13, 0.06, -0.02]} s={[0.04, 0.22, 0.16]} c={h} /></>;
    case 'bob':
      return <>{cap()}<M p={[0, 0.07, -0.08]} s={[0.29, 0.18, 0.12]} c={h} /><M p={[-0.135, 0.08, 0.01]} s={[0.04, 0.16, 0.18]} c={h} /><M p={[0.135, 0.08, 0.01]} s={[0.04, 0.16, 0.18]} c={h} /></>;
    case 'curly':
      return (
        <>
          {cap(0.6)}
          {[[-0.08, 0.24, 0.04], [0.06, 0.26, 0.05], [0, 0.29, -0.03], [-0.1, 0.2, -0.07], [0.1, 0.21, -0.06], [0, 0.22, -0.11]].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]} material={flat(h)} castShadow>
              <icosahedronGeometry args={[0.06, 0]} />
            </mesh>
          ))}
        </>
      );
  }
}

function Outfit({ look }: { look: Look }) {
  const { top, accent } = look;
  switch (look.outfit) {
    case 'blazer':
      return (
        <>
          <M p={[0, 0.34, 0.095]} s={[0.1, 0.3, 0.02]} c={accent} />
          <M p={[0, 0.3, 0.108]} s={[0.035, 0.22, 0.01]} c="#7f1d1d" />
          <M p={[-0.07, 0.38, 0.1]} s={[0.05, 0.18, 0.02]} c={top} r={[0, 0, 0.35]} />
          <M p={[0.07, 0.38, 0.1]} s={[0.05, 0.18, 0.02]} c={top} r={[0, 0, -0.35]} />
        </>
      );
    case 'hoodie':
      return (
        <>
          <mesh position={[0, 0.52, -0.06]} rotation={[Math.PI / 2 - 0.3, 0, 0]} material={flat(top)} castShadow>
            <torusGeometry args={[0.1, 0.04, 4, 8]} />
          </mesh>
          <M p={[0, 0.12, 0.1]} s={[0.2, 0.1, 0.02]} c={accent} />
          <M p={[-0.03, 0.4, 0.11]} s={[0.01, 0.12, 0.01]} c="#f8fafc" />
          <M p={[0.03, 0.4, 0.11]} s={[0.01, 0.12, 0.01]} c="#f8fafc" />
        </>
      );
    case 'vest':
      return (
        <>
          <M p={[-0.075, 0.27, 0.1]} s={[0.12, 0.4, 0.02]} c={top} />
          <M p={[0.075, 0.27, 0.1]} s={[0.12, 0.4, 0.02]} c={top} />
          <M p={[0, 0.27, 0.095]} s={[0.04, 0.4, 0.015]} c={accent} />
        </>
      );
    case 'sweater':
      return (
        <mesh position={[0, 0.53, 0]} rotation={[Math.PI / 2, 0, 0]} material={flat(accent)} castShadow>
          <torusGeometry args={[0.075, 0.025, 4, 8]} />
        </mesh>
      );
    case 'rolled':
      return <M p={[0, 0.47, 0.09]} s={[0.14, 0.06, 0.02]} c={accent} r={[0.2, 0, 0]} />;
  }
}

export const CharacterBody = forwardRef<Rig, { look: Look; color: string }>(function CharacterBody({ look, color }, ref) {
  const r = {
    hips: useRef<THREE.Group>(null!), torso: useRef<THREE.Group>(null!), head: useRef<THREE.Group>(null!),
    lSh: useRef<THREE.Group>(null!), rSh: useRef<THREE.Group>(null!), lEl: useRef<THREE.Group>(null!), rEl: useRef<THREE.Group>(null!),
    lHip: useRef<THREE.Group>(null!), rHip: useRef<THREE.Group>(null!), lKn: useRef<THREE.Group>(null!), rKn: useRef<THREE.Group>(null!),
    mug: useRef<THREE.Group>(null!), folder: useRef<THREE.Group>(null!), marker: useRef<THREE.Group>(null!),
  };
  useImperativeHandle(ref, () => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.current])) as unknown as Rig);

  // blazer/vest wear a shirt underneath; rolled sleeves show skin on forearms
  const torsoColor = look.outfit === 'vest' ? look.accent : look.outfit === 'rolled' ? look.top : look.top;
  const upperArm = look.outfit === 'vest' ? look.accent : look.top;
  const forearm = look.outfit === 'rolled' ? look.skin : look.outfit === 'vest' ? look.accent : look.top;

  const arm = (side: 1 | -1) => (
    <group ref={side === 1 ? r.lSh : r.rSh} position={[side * 0.23, 0.49, 0]}>
      <mesh position={[0, -0.01, 0]} material={flat(look.top)} castShadow>
        <icosahedronGeometry args={[0.065, 0]} />
      </mesh>
      <C p={[0, -0.14, 0]} rt={0.056} rb={0.05} h={0.28} c={upperArm} />
      <group ref={side === 1 ? r.lEl : r.rEl} position={[0, -0.28, 0]}>
        {look.outfit === 'rolled' && <C p={[0, -0.01, 0]} rt={0.056} rb={0.056} h={0.05} c={look.top} />}
        <C p={[0, -0.13, 0]} rt={0.048} rb={0.042} h={0.26} c={forearm} />
        <M p={[0, -0.3, 0.01]} s={[0.065, 0.09, 0.05]} c={look.skin} />
        {side === -1 && (
          <>
            <group ref={r.mug} position={[0, -0.31, 0.06]} visible={false}>
              <C p={[0, 0, 0]} rt={0.04} rb={0.035} h={0.09} c="#f8fafc" />
              <M p={[0.045, 0, 0]} s={[0.02, 0.05, 0.015]} c="#f8fafc" />
              <C p={[0, 0.046, 0]} rt={0.034} rb={0.034} h={0.004} c="#5b3a1e" />
            </group>
            <group ref={r.folder} position={[0, -0.3, 0.07]} visible={false}>
              <M p={[0, 0, 0]} s={[0.02, 0.24, 0.18]} c={color} />
              <M p={[0.012, 0, 0]} s={[0.004, 0.2, 0.14]} c="#f8fafc" />
            </group>
            <group ref={r.marker} position={[0, -0.34, 0.02]} visible={false}>
              <C p={[0, 0, 0]} rt={0.012} rb={0.012} h={0.12} c={color} />
            </group>
          </>
        )}
      </group>
    </group>
  );

  const leg = (side: 1 | -1) => (
    <group ref={side === 1 ? r.lHip : r.rHip} position={[side * 0.095, -0.02, 0]}>
      <C p={[0, -0.21, 0]} rt={0.078} rb={0.064} h={0.42} c={look.bottom} />
      <group ref={side === 1 ? r.lKn : r.rKn} position={[0, -0.42, 0]}>
        <C p={[0, -0.2, 0]} rt={0.062} rb={0.05} h={0.42} c={look.bottom} />
        <M p={[0, -0.44, 0.045]} s={[0.11, 0.08, 0.25]} c={look.shoes} />
      </group>
    </group>
  );

  return (
    <group ref={r.hips} position={[0, 0.92, 0]}>
      <M p={[0, -0.02, 0]} s={[0.34, 0.15, 0.21]} c={look.bottom} />
      <M p={[0, 0.06, 0]} s={[0.35, 0.04, 0.22]} c="#1f2937" />
      {leg(1)}
      {leg(-1)}
      <group ref={r.torso} position={[0, 0.05, 0]}>
        <C p={[0, 0.27, 0]} rt={0.21} rb={0.17} h={0.5} c={torsoColor} seg={6} s={[1, 1, 0.6]} />
        <Outfit look={look} />
        {/* role badge on the chest */}
        <mesh position={[0.1, 0.37, 0.108]} material={flat(color, { emissive: color, ei: 0.6 })}>
          <boxGeometry args={[0.06, 0.04, 0.012]} />
        </mesh>
        <C p={[0, 0.55, 0]} rt={0.05} rb={0.055} h={0.08} c={look.skin} />
        {arm(1)}
        {arm(-1)}
        <group ref={r.head} position={[0, 0.6, 0]}>
          <mesh position={[0, 0.13, 0]} scale={[1, 1.12, 1.04]} material={flat(look.skin)} castShadow>
            <dodecahedronGeometry args={[0.13, 0]} />
          </mesh>
          <M p={[-0.045, 0.14, 0.122]} s={[0.025, 0.03, 0.01]} c="#111827" />
          <M p={[0.045, 0.14, 0.122]} s={[0.025, 0.03, 0.01]} c="#111827" />
          <M p={[0, 0.105, 0.135]} s={[0.025, 0.04, 0.025]} c={look.skin} />
          <M p={[0, 0.06, 0.122]} s={[0.05, 0.012, 0.01]} c="#7f1d1d" />
          {look.glasses && (
            <>
              <M p={[-0.045, 0.14, 0.132]} s={[0.06, 0.045, 0.008]} c="#0f172a" />
              <M p={[0.045, 0.14, 0.132]} s={[0.06, 0.045, 0.008]} c="#0f172a" />
              <M p={[-0.045, 0.14, 0.137]} s={[0.045, 0.03, 0.004]} c="#bae6fd" />
              <M p={[0.045, 0.14, 0.137]} s={[0.045, 0.03, 0.004]} c="#bae6fd" />
            </>
          )}
          {look.beard && <M p={[0, 0.05, 0.08]} s={[0.2, 0.08, 0.1]} c={look.hair} />}
          <Hair look={look} />
          {look.headphones && (
            <>
              <M p={[0, 0.29, 0]} s={[0.3, 0.03, 0.04]} c="#111827" />
              <M p={[-0.145, 0.13, 0]} s={[0.04, 0.1, 0.09]} c="#111827" />
              <M p={[0.145, 0.13, 0]} s={[0.04, 0.1, 0.09]} c="#111827" />
            </>
          )}
        </group>
      </group>
    </group>
  );
});
