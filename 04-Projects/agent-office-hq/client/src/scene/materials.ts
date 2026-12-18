import * as THREE from 'three';

/** Shared flat-shaded (faceted, Synty-style) materials, cached by key. */
const cache = new Map<string, THREE.Material>();

export function flat(color: string, opts: { rough?: number; metal?: number; emissive?: string; ei?: number } = {}) {
  const key = `f|${color}|${opts.rough ?? 0.8}|${opts.metal ?? 0}|${opts.emissive ?? ''}|${opts.ei ?? 0}`;
  let m = cache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: opts.rough ?? 0.8,
      metalness: opts.metal ?? 0,
      emissive: opts.emissive ?? '#000000',
      emissiveIntensity: opts.ei ?? 0,
    });
    cache.set(key, m);
  }
  return m;
}

export function glass(tint = '#bfe3f5', opacity = 0.16) {
  const key = `g|${tint}|${opacity}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: tint,
      transparent: true,
      opacity,
      roughness: 0.05,
      metalness: 0.1,
      depthWrite: false,
      side: THREE.DoubleSide,
      flatShading: true,
    });
    cache.set(key, m);
  }
  return m;
}

/** Decals that lie on the floor: lifted + polygon offset so they never z-fight. */
export function decal(color: string, opacity = 1) {
  const key = `d|${color}|${opacity}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      roughness: 0.95,
      transparent: opacity < 1,
      opacity,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    cache.set(key, m);
  }
  return m;
}

export const ALU = '#c3c9cf';
export const WOOD = '#b0794a';
export const DESK_TOP = '#e9e4da';
export const DARK = '#2b2f36';
