import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useOffice } from '../store/useOffice';
import { runtime } from '../sim/runtime';
import { SPOTS } from '../world/layout';
import { STATE_COLOR } from '../hud/AgentBadge';

/** Walk-In mode: when you step close to an agent, float a crisp readout of exactly what they are doing. */
export function WorkstationReadout() {
  const { camera } = useThree();
  const [near, setNear] = useState<string | undefined>();
  const [pos, setPos] = useState<[number, number, number]>([0, 0, 0]);
  const acc = useRef(0);
  const a = useOffice((s) => (near ? s.agents[near] : undefined));

  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.15) return;
    acc.current = 0;
    let best: string | undefined;
    let bd = 2.8;
    for (const [id, rt] of runtime) {
      const d = Math.hypot(rt.x - camera.position.x, rt.z - camera.position.z);
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    if (best !== near) setNear(best);
    if (best) {
      const rt = runtime.get(best)!;
      const seat = rt.seatId ? SPOTS[rt.seatId] : undefined;
      const x = seat ? seat.x : rt.x;
      const z = seat ? seat.z : rt.z;
      setPos([x, rt.sit > 0.5 ? 1.75 : 2.2, z]);
    }
  });

  if (!a) return null;
  const spot = SPOTS[a.goal.spotId];
  const lines = a.calls.slice(0, 3);
  return (
    <Html position={pos} center distanceFactor={2.6} zIndexRange={[40, 20]} style={{ pointerEvents: 'none' }}>
      <div className="w-[300px] rounded-xl border border-cyan-300/40 bg-slate-950/85 p-3 font-mono text-[12px] text-slate-100 shadow-2xl backdrop-blur">
        <div className="mb-1 flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATE_COLOR[a.state] }} />
          <span className="font-sans text-sm font-bold">{a.name}</span>
          <span className="rounded px-1.5 text-[10px] font-bold" style={{ background: a.color }}>{a.title}</span>
        </div>
        <div className="text-[11px] text-slate-400">{a.state} · {spot?.label ?? a.goal.spotId}</div>
        {a.task && <div className="mt-1.5 text-[11px] text-amber-200">▸ {a.task}</div>}
        {a.file && <div className="mt-1.5 truncate text-cyan-300">📄 {a.file}</div>}
        {a.command && <div className="mt-1 truncate text-emerald-300">$ {a.command}</div>}
        {!a.file && !a.command && a.detail && <div className="mt-1.5 truncate text-cyan-300">{a.detail}</div>}
        {a.speech && <div className="mt-1.5 line-clamp-3 font-sans text-[11px] text-slate-200">“{a.speech}”</div>}
        {lines.length > 0 && (
          <div className="mt-2 border-t border-white/10 pt-1.5 text-[10px] text-slate-400">
            {lines.map((c) => (
              <div key={c.id} className="truncate">
                <span className={c.status === 'running' ? 'text-amber-300' : c.status === 'failed' ? 'text-rose-400' : 'text-emerald-400'}>●</span> {c.detail ?? c.tool}
              </div>
            ))}
          </div>
        )}
      </div>
    </Html>
  );
}
