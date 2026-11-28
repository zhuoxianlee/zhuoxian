import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useAnimations, useGLTF } from '@react-three/drei';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as THREE from 'three';
import { useOffice } from '../store/useOffice';
import { CHARACTER_MODEL } from './modelRegistry';

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Rigged({ id, color }: { id: string; color: string }) {
  const group = useRef<THREE.Group>(null);
  const { scene, animations } = useGLTF(CHARACTER_MODEL.url);
  const clone = useMemo(() => {
    const c = SkeletonUtils.clone(scene);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        if (m.name.toLowerCase().includes('shirt') || m.name.toLowerCase().includes('top')) {
          m.material = (m.material as THREE.MeshStandardMaterial).clone();
          (m.material as THREE.MeshStandardMaterial).color.set(color);
        }
      }
    });
    return c;
  }, [scene, color]);
  const { actions } = useAnimations(animations, group);
  const state = useOffice((s) => s.agents[id]?.state ?? 'Idle');
  useEffect(() => {
    const name = CHARACTER_MODEL.clips[state] ?? CHARACTER_MODEL.clips.Idle;
    const action = name ? actions[name] : undefined;
    action?.reset().fadeIn(0.25).play();
    return () => {
      action?.fadeOut(0.25);
    };
  }, [state, actions]);
  return (
    <group ref={group} scale={CHARACTER_MODEL.scale ?? 1}>
      <primitive object={clone} />
    </group>
  );
}

/** Mixamo-style rigged .glb character (opt-in via modelRegistry); falls back to the procedural body. */
export function GlbCharacter({ id, color, fallback }: { id: string; color: string; fallback: ReactNode }) {
  return (
    <Boundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <Rigged id={id} color={color} />
      </Suspense>
    </Boundary>
  );
}
