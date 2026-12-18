import { useEffect, useState } from 'react';
import { CheckCircle2, CircleDashed, Loader2, X } from 'lucide-react';
import { useOffice } from '../store/useOffice';
import { ROLE_COLORS } from '../sim/roster';

/** The team's plan, each agent's result as it finishes, and the Lead's final answer. */
export function MissionPanel() {
  const m = useOffice((s) => s.mission);
  const councilOpen = useOffice((s) => s.council.active || s.council.lines.length > 0);
  const setMission = useOffice((s) => s.setMission);
  const agents = useOffice((s) => s.agents);
  const attachCount = useOffice((s) => s.attachments.length);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (m.status !== 'thinking') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [m.status]);

  const bottomOffset = attachCount ? 166 : 118;
  if (m.status === 'idle') return null;
  if (m.mode === 'council' && m.status !== 'error' && (councilOpen || m.status !== 'thinking')) return null;
  const secs = m.startedAt ? Math.max(0, Math.round((now - m.startedAt) / 1000)) : 0;

  return (
    <div style={{ bottom: bottomOffset }} className="pointer-events-auto absolute left-3 z-10 flex max-h-[calc(100%-240px)] w-[min(520px,calc(100%-24px))] flex-col rounded-2xl border border-sky-300/30 bg-slate-950/75 text-white shadow-2xl backdrop-blur-xl">
      <div className="flex items-start gap-2 border-b border-white/10 px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">{m.mode === 'council' ? '9-Council' : 'Team mission'}{m.offline ? ' · offline simulation' : ''}</div>
          <div className="text-sm font-semibold">{m.question}</div>
        </div>
        {(m.status === 'done' || m.status === 'error') && (
          <button onClick={() => setMission({ status: 'idle' })} className="rounded p-1 hover:bg-white/10" title="Close"><X className="h-4 w-4" /></button>
        )}
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto px-3 py-2 text-[12px] leading-relaxed">
        {m.status === 'thinking' && (
          <div className="flex items-center gap-2 text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            {m.mode === 'council' ? 'Council members are taking their seats while Claude deliberates' : 'The Integrator is planning at the whiteboard'}… {secs}s
          </div>
        )}
        {m.status === 'error' && <div className="rounded-lg bg-rose-500/15 p-2 text-rose-200">{m.error}</div>}
        {m.summary && <div className="text-slate-300"><span className="font-semibold text-violet-300">Plan:</span> {m.summary}</div>}
        {m.assignments.map((a) => {
          const ag = agents[a.role] ?? agents[`sub-${a.role}`];
          const color = ag?.color ?? ROLE_COLORS.generic;
          return (
            <div key={a.role} className="rounded-lg bg-white/5 p-2">
              <div className="flex items-center gap-2">
                {a.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <CircleDashed className="h-4 w-4 shrink-0 animate-spin text-slate-400 [animation-duration:3s]" />}
                <span className="rounded px-1.5 text-[10px] font-bold" style={{ background: color }}>{ag ? (ag.role === 'routine' ? ag.name : ag.title) : a.role}</span>
                <span className="min-w-0 flex-1 truncate text-slate-200">{a.task}</span>
              </div>
              {a.done && <div className="mt-1 pl-6 text-slate-300">{a.result}</div>}
            </div>
          );
        })}
        {m.final && m.mode === 'team' && (
          <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-2">
            <div className="mb-1 text-[11px] font-bold text-emerald-300">决策整合者 · final answer</div>
            <div className="whitespace-pre-wrap">{m.final}</div>
          </div>
        )}
      </div>
    </div>
  );
}
