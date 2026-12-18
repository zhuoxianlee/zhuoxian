import { FURNITURE, GRID_H, GRID_W, PARTITIONS, X0, Z0, type Furniture } from './layout';

/** Doorway-aware navigation grid: furniture blocks cells, walls block the *edges* between cells. */
const blocked = new Uint8Array(GRID_W * GRID_H);
/** edgeV[k * GRID_H + j]: wall on line x = X0 + k between cells (k-1, j) and (k, j) */
const edgeV = new Uint8Array((GRID_W + 1) * GRID_H);
/** edgeH[k * GRID_W + i]: wall on line z = Z0 + k between cells (i, k-1) and (i, k) */
const edgeH = new Uint8Array((GRID_H + 1) * GRID_W);

export interface Rect { x0: number; x1: number; z0: number; z1: number }

export function furnitureRects(f: Furniture): Rect[] {
  const rects: Rect[] = [{ x0: f.x - f.w / 2, x1: f.x + f.w / 2, z0: f.z - f.d / 2, z1: f.z + f.d / 2 }];
  if (f.wing) {
    const cz = Math.cos(f.rot) >= 0 ? 1 : -1;
    const xe = f.x + (f.wing * f.w) / 2;
    const za = f.z + (cz * f.d) / 2;
    const zb = za + cz * 0.5;
    rects.push({ x0: Math.min(xe, xe - f.wing * 0.5), x1: Math.max(xe, xe - f.wing * 0.5), z0: Math.min(za, zb), z1: Math.max(za, zb) });
  }
  return rects;
}

function build() {
  for (const f of FURNITURE) {
    if (!f.blocks) continue;
    for (const r of furnitureRects(f)) {
      for (let i = 0; i < GRID_W; i++) {
        const ox = Math.min(r.x1, X0 + i + 1) - Math.max(r.x0, X0 + i);
        if (ox <= 0.1) continue;
        for (let j = 0; j < GRID_H; j++) {
          const oz = Math.min(r.z1, Z0 + j + 1) - Math.max(r.z0, Z0 + j);
          if (oz > 0.1) blocked[j * GRID_W + i] = 1;
        }
      }
    }
  }
  for (const p of PARTITIONS) {
    const inDoor = (c: number) => p.doors.some(([a, b]) => c > a && c < b);
    if (p.axis === 'z') {
      const k = Math.round(p.at - Z0);
      for (let i = 0; i < GRID_W; i++) {
        const c = X0 + i + 0.5;
        if (c > p.from && c < p.to && !inDoor(c)) edgeH[k * GRID_W + i] = 1;
      }
    } else {
      const k = Math.round(p.at - X0);
      for (let j = 0; j < GRID_H; j++) {
        const c = Z0 + j + 0.5;
        if (c > p.from && c < p.to && !inDoor(c)) edgeV[k * GRID_H + j] = 1;
      }
    }
  }
}
build();

export const cellOf = (x: number, z: number): [number, number] => [Math.floor(x - X0), Math.floor(z - Z0)];
export const cellCenter = (i: number, j: number): [number, number] => [X0 + i + 0.5, Z0 + j + 0.5];
export const inBounds = (i: number, j: number) => i >= 0 && j >= 0 && i < GRID_W && j < GRID_H;
export const isWalkable = (i: number, j: number) => inBounds(i, j) && !blocked[j * GRID_W + i];
export const isBlockedCell = (i: number, j: number) => !isWalkable(i, j);

/** orthogonal step allowed? (no wall on the shared edge, target walkable) */
function orth(i: number, j: number, di: number, dj: number): boolean {
  const ni = i + di;
  const nj = j + dj;
  if (!isWalkable(ni, nj)) return false;
  if (di !== 0) return !edgeV[Math.max(i, ni) * GRID_H + j];
  return !edgeH[Math.max(j, nj) * GRID_W + i];
}

/** step to an 8-neighbour without cutting corners through walls / furniture */
export function canStep(i: number, j: number, di: number, dj: number): boolean {
  if (di === 0 || dj === 0) return orth(i, j, di, dj);
  return orth(i, j, di, 0) && orth(i + di, j, 0, dj) && orth(i, j, 0, dj) && orth(i, j + dj, di, 0);
}

export function nearestWalkable(i: number, j: number): [number, number] {
  if (isWalkable(i, j)) return [i, j];
  let best: [number, number] = [i, j];
  let bestD = Infinity;
  for (let a = 0; a < GRID_W; a++) {
    for (let b = 0; b < GRID_H; b++) {
      if (!isWalkable(a, b)) continue;
      const d = (a - i) ** 2 + (b - j) ** 2;
      if (d < bestD) {
        bestD = d;
        best = [a, b];
      }
    }
  }
  return best;
}

const DIRS: [number, number, number][] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

/** A* over the grid (octile heuristic). Returns cell list including start and goal, or null. */
export function astar(start: [number, number], goal: [number, number]): [number, number][] | null {
  const [si, sj] = nearestWalkable(...start);
  const [gi, gj] = nearestWalkable(...goal);
  const idx = (i: number, j: number) => j * GRID_W + i;
  const g = new Float32Array(GRID_W * GRID_H).fill(Infinity);
  const came = new Int32Array(GRID_W * GRID_H).fill(-1);
  const closed = new Uint8Array(GRID_W * GRID_H);
  const h = (i: number, j: number) => {
    const dx = Math.abs(i - gi);
    const dz = Math.abs(j - gj);
    return dx + dz + (Math.SQRT2 - 2) * Math.min(dx, dz);
  };
  const open: { i: number; j: number; f: number }[] = [{ i: si, j: sj, f: h(si, sj) }];
  g[idx(si, sj)] = 0;
  while (open.length) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (open[k].f < open[bi].f) bi = k;
    const cur = open.splice(bi, 1)[0];
    const ci = idx(cur.i, cur.j);
    if (closed[ci]) continue;
    closed[ci] = 1;
    if (cur.i === gi && cur.j === gj) {
      const out: [number, number][] = [];
      let c = ci;
      while (c !== -1) {
        out.push([c % GRID_W, Math.floor(c / GRID_W)]);
        c = came[c];
      }
      return out.reverse();
    }
    for (const [di, dj, cost] of DIRS) {
      if (!canStep(cur.i, cur.j, di, dj)) continue;
      const ni = cur.i + di;
      const nj = cur.j + dj;
      const nk = idx(ni, nj);
      if (closed[nk]) continue;
      const ng = g[ci] + cost;
      if (ng < g[nk]) {
        g[nk] = ng;
        came[nk] = ci;
        open.push({ i: ni, j: nj, f: ng + h(ni, nj) });
      }
    }
  }
  return null;
}

/** Can a body of radius r slide in a straight line from a to b on the grid? */
export function lineClear(ax: number, az: number, bx: number, bz: number, r = 0.22): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) return true;
  const px = (-dz / len) * r;
  const pz = (dx / len) * r;
  const steps = Math.ceil(len / 0.08);
  for (const o of [0, 1, -1]) {
    let [pi, pj] = cellOf(ax + px * o, az + pz * o);
    if (o === 0 && !isWalkable(pi, pj)) return false;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const [ci, cj] = cellOf(ax + dx * t + px * o, az + dz * t + pz * o);
      if (ci === pi && cj === pj) continue;
      const di = Math.sign(ci - pi);
      const dj = Math.sign(cj - pj);
      if (Math.abs(ci - pi) > 1 || Math.abs(cj - pj) > 1 || !canStep(pi, pj, di, dj)) return false;
      pi = ci;
      pj = cj;
    }
  }
  return true;
}

/** World-space path from (x,z) to (tx,tz): A* over cells, then string-pulled. */
export function findPath(x: number, z: number, tx: number, tz: number): [number, number][] {
  const cells = astar(cellOf(x, z), cellOf(tx, tz));
  if (!cells) return [[tx, tz]];
  const pts: [number, number][] = cells.map(([i, j]) => cellCenter(i, j));
  pts[0] = [x, z];
  pts.push([tx, tz]);
  // string pulling over interior points (start & final spot kept)
  const out: [number, number][] = [pts[0]];
  let a = 0;
  while (a < pts.length - 1) {
    let b = pts.length - 1;
    while (b > a + 1 && !lineClear(pts[a][0], pts[a][1], pts[b][0], pts[b][1])) b--;
    out.push(pts[b]);
    a = b;
  }
  return out.slice(1);
}

/** First-person collision: can the camera body (radius r) stand at (x,z) having come from (fx,fz)? */
export function canOccupy(fx: number, fz: number, x: number, z: number, r = 0.28): boolean {
  for (const [ox, oz] of [[r, r], [r, -r], [-r, r], [-r, -r], [0, 0]]) {
    const [ai, aj] = cellOf(fx + ox, fz + oz);
    const [bi, bj] = cellOf(x + ox, z + oz);
    if (!isWalkable(bi, bj)) return false;
    if (ai === bi && aj === bj) continue;
    const di = Math.sign(bi - ai);
    const dj = Math.sign(bj - aj);
    if (Math.abs(bi - ai) > 1 || Math.abs(bj - aj) > 1) return false;
    if (isWalkable(ai, aj) && !canStep(ai, aj, di, dj)) return false;
  }
  return true;
}

export const navDebug = { blocked, edgeV, edgeH };
