import { MousePointer2 } from 'lucide-react';
import { useOffice } from '../store/useOffice';
import { ANIM_STATES } from '../types';
import { STATE_COLOR } from './AgentBadge';

export function WalkOverlay() {
  const camera = useOffice((s) => s.camera);
  const locked = useOffice((s) => s.pointerLocked);
  if (camera !== 'walk') return null;
  return (
    <>
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2">
        <div className="absolute left-1/2 top-0 h-full w-[2px] -translate-x-1/2 bg-white/80" />
        <div className="absolute left-0 top-1/2 h-[2px] w-full -translate-y-1/2 bg-white/80" />
      </div>
      {!locked && (
        <button id="walk-lock" className="pointer-events-auto absolute left-1/2 top-1/2 mt-10 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-white/20 bg-slate-900/75 px-4 py-3 text-sm text-white shadow-2xl backdrop-blur hover:bg-slate-900/90">
          <MousePointer2 className="h-4 w-4" />
          <span>
            <b>Click to look around</b> · WASD / arrows to walk · Shift sprint · Esc release · Tab back to Director
          </span>
        </button>
      )}
    </>
  );
}

export function Legend() {
  const camera = useOffice((s) => s.camera);
  const council = useOffice((s) => s.council.active || s.council.lines.length > 0);
  if (council) return null;
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 hidden rounded-xl border border-white/10 bg-slate-900/50 px-3 py-2 text-[10px] text-slate-200 backdrop-blur md:block">
      <div className="mb-1 font-semibold text-slate-300">{camera === 'director' ? 'Drag orbit · Right-drag pan · Scroll zoom · Click agent/room to focus' : 'Walk up to a desk to read what the agent is running'}</div>
      <div className="grid grid-cols-4 gap-x-3 gap-y-0.5">
        {ANIM_STATES.map((s) => (
          <span key={s} className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full" style={{ background: STATE_COLOR[s] }} />{s}</span>
        ))}
      </div>
    </div>
  );
}
