import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { useOffice } from '../store/useOffice';
import { canOccupy } from '../world/nav';

export const DIRECTOR_HOME = { pos: new THREE.Vector3(17.5, 19, 21.5), target: new THREE.Vector3(3.2, 0, 0.6) };
const EYE = 1.65;

function Director() {
  const controls = useRef<OrbitImpl>(null);
  const { camera } = useThree();
  const focus = useOffice((s) => s.focus);
  const anim = useRef<{ target: THREE.Vector3; pos: THREE.Vector3 } | null>(null);

  useEffect(() => {
    (camera as THREE.PerspectiveCamera).fov = 40;
    camera.updateProjectionMatrix();
    camera.position.copy(DIRECTOR_HOME.pos);
    controls.current?.target.copy(DIRECTOR_HOME.target);
    controls.current?.update();
  }, [camera]);

  useEffect(() => {
    if (!focus || !controls.current) return;
    const target = new THREE.Vector3(focus.x, focus.y ?? 0, focus.z);
    const dir = camera.position.clone().sub(controls.current.target).normalize();
    if (dir.y < 0.35) dir.y = 0.6;
    dir.normalize();
    anim.current = { target, pos: target.clone().add(dir.multiplyScalar(focus.dist ?? 9)) };
  }, [focus, camera]);

  useFrame((_, delta) => {
    const c = controls.current;
    if (!c || !anim.current) return;
    const k = 1 - Math.exp(-4 * Math.min(delta, 0.05));
    c.target.lerp(anim.current.target, k);
    camera.position.lerp(anim.current.pos, k);
    c.update();
    if (camera.position.distanceTo(anim.current.pos) < 0.05) anim.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={4}
      maxDistance={48}
      maxPolarAngle={1.38}
      screenSpacePanning={false}
      onStart={() => (anim.current = null)}
    />
  );
}

const keys = new Set<string>();

function WalkIn() {
  const { camera } = useThree();
  const setLocked = useOffice((s) => s.setPointerLocked);
  const bob = useRef(0);

  useEffect(() => {
    (camera as THREE.PerspectiveCamera).fov = 70;
    camera.updateProjectionMatrix();
    camera.position.set(0, EYE, 7.6);
    camera.lookAt(0, EYE, 0);
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    const down = (e: KeyboardEvent) => {
      if (!typing(e)) keys.add(e.code);
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    const blur = () => keys.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      keys.clear();
    };
  }, [camera]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
    const r = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
    const move = fwd.multiplyScalar(f).add(right.multiplyScalar(r));
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar((sprint ? 5.2 : 2.6) * dt);
      const { x, z } = camera.position;
      // axis-separated collision → slide along walls, glass and desks
      if (canOccupy(x, z, x + move.x, z)) camera.position.x += move.x;
      if (canOccupy(camera.position.x, z, camera.position.x, z + move.z)) camera.position.z += move.z;
      bob.current += dt * (sprint ? 14 : 9);
    }
    camera.position.y = EYE + Math.sin(bob.current) * 0.025;
  });

  return <PointerLockControls selector="#walk-lock" onLock={() => setLocked(true)} onUnlock={() => setLocked(false)} />;
}

export function CameraRig() {
  const mode = useOffice((s) => s.camera);
  return mode === 'director' ? <Director /> : <WalkIn />;
}
