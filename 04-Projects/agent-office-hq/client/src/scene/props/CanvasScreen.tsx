import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { flat } from '../materials';

/**
 * Wall/desk screen with a live canvas texture (emissive, so it glows like a real display).
 * `paint` is re-run at `fps` while `animate`, and whenever `deps` change.
 */
export function CanvasScreen({
  w, h, px = 256, paint, deps, animate = false, fps = 8, glow = 1, bezel = '#1f2329', depth = 0.05,
}: {
  w: number;
  h: number;
  px?: number;
  paint: (ctx: CanvasRenderingContext2D, cw: number, ch: number, t: number) => void;
  deps: unknown[];
  animate?: boolean;
  fps?: number;
  glow?: number;
  bezel?: string;
  depth?: number;
}) {
  const { canvas, tex, mat } = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = Math.round((px * h) / w);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: glow, roughness: 0.4 });
    return { canvas, tex, mat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [px, w, h]);
  const paintRef = useRef(paint);
  paintRef.current = paint;
  const last = useRef(-1);

  const draw = (t: number) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    paintRef.current(ctx, canvas.width, canvas.height, t);
    tex.needsUpdate = true;
  };

  useEffect(() => {
    draw(performance.now() / 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    mat.emissiveIntensity = glow;
  }, [glow, mat]);
  useEffect(() => () => {
    tex.dispose();
    mat.dispose();
  }, [tex, mat]);

  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.elapsedTime;
    if (t - last.current < 1 / fps) return;
    last.current = t;
    draw(t);
  });

  return (
    <group>
      <mesh position={[0, 0, -depth / 2]} material={flat(bezel, { rough: 0.5 })} castShadow>
        <boxGeometry args={[w + 0.06, h + 0.06, depth]} />
      </mesh>
      <mesh position={[0, 0, 0.002]} material={mat}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  );
}
