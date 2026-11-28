import { Building2, Footprints, Landmark, Play, RotateCcw, Square, Users, Video } from 'lucide-react';
import { useOffice } from '../store/useOffice';
import { playDemo, resetOffice } from '../sim/demoPlayer';

export function TopBar() {
  const connection = useOffice((s) => s.connection);
  const camera = useOffice((s) => s.camera);
  const setCamera = useOffice((s) => s.setCamera);
  const active = useOffice((s) => Object.values(s.agents).filter((a) => a.active && a.id !== 'lead').length);
  const total = useOffice((s) => s.order.length);
  const demo = useOffice((s) => s.demo);
  const progress = useOffice((s) => s.demoProgress);
  const live = connection === 'live';

  return (
    <div className="pointer-events-auto absolute left-3 right-3 top-3 flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-slate-900/55 px-3 py-2 text-white shadow-2xl backdrop-blur-xl md:right-[372px]">
      <div className="flex items-center gap-2 pr-2">
        <Building2 className="h-5 w-5 text-sky-300" />
        <span className="text-sm font-bold tracking-wide">Agent Office HQ</span>
      </div>
      <span className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${live ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-200'}`} title={live ? 'Connected to ws://localhost:4310' : 'Hook server offline — demos run in the browser'}>
        <span className={`h-2 w-2 rounded-full ${live ? 'animate-pulse bg-emerald-400' : 'bg-amber-400'}`} />
        {live ? 'Live Hook Server' : connection === 'connecting' ? 'Connecting…' : 'Demo Mode'}
      </span>
      <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs" title="active sub-agents / agents in office">
        <Users className="h-3.5 w-3.5" /> {active} active · {total} in office
      </span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        <button
          onClick={() => setCamera(camera === 'director' ? 'walk' : 'director')}
          className="flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold hover:bg-white/20"
          title="Toggle camera (Tab)"
        >
          {camera === 'director' ? <Footprints className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
          {camera === 'director' ? 'Walk In' : 'Director View'}
          <kbd className="rounded bg-black/30 px-1 text-[10px]">Tab</kbd>
        </button>
        {demo ? (
          <button onClick={resetOffice} className="relative flex items-center gap-1.5 overflow-hidden rounded-lg bg-rose-500/80 px-3 py-1.5 text-xs font-semibold hover:bg-rose-500">
            <span className="absolute inset-y-0 left-0 bg-white/20" style={{ width: `${progress * 100}%` }} />
            <Square className="relative h-3.5 w-3.5" /> <span className="relative">Stop {demo === 'council' ? 'Council' : demo === 'mission' ? 'Mission' : 'Demo'}</span>
          </button>
        ) : (
          <>
            <button onClick={() => playDemo('feature')} className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold shadow hover:bg-sky-400" title="Simulate Real Feature Build: Lead + 3 sub-agents">
              <Play className="h-3.5 w-3.5" /> Run Live Multi-Agent Demo
            </button>
            <button onClick={() => playDemo('council')} className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-900 shadow hover:bg-amber-400" title="Replay a /anthropic-skills:council run with the 9 members">
              <Landmark className="h-3.5 w-3.5" /> Convene 9-Council
            </button>
          </>
        )}
        <button onClick={resetOffice} className="rounded-lg bg-white/10 p-1.5 hover:bg-white/20" title="Reset office">
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
