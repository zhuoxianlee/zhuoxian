import { useEffect, useRef } from 'react';
import { Landmark, X } from 'lucide-react';
import { useOffice } from '../store/useOffice';
import { COUNCIL, COUNCIL_BY_ID } from '../sim/roster';

const PHASES = { 1: '1. 本质与基准', 2: '2. 多维推演与对抗', 3: '3. 最终定案与执行动线' } as const;

/** Live transcript of the 9-Council, in the skill's 3-phase output format. */
export function CouncilPanel() {
  const c = useOffice((s) => s.council);
  const setCouncil = useOffice((s) => s.setCouncil);
  const attachCount = useOffice((s) => s.attachments.length);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    body.current?.scrollTo({ top: body.current.scrollHeight, behavior: 'smooth' });
  }, [c.lines.length, c.verdict]);
  const bottomOffset = attachCount ? 166 : 118;
  if (!c.active && !c.lines.length) return null;
  return (
    <div style={{ bottom: bottomOffset }} className="pointer-events-auto absolute left-3 z-10 flex max-h-[calc(100%-240px)] w-[min(520px,calc(100%-24px))] flex-col rounded-2xl border border-yellow-300/30 bg-slate-950/70 text-white shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <Landmark className="h-4 w-4 text-yellow-300" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-yellow-200">🏛️ Claude 9-Council</div>
          <div className="truncate text-[11px] text-slate-300">{c.topic}</div>
        </div>
        {!c.active && (
          <button onClick={() => setCouncil({ lines: [], verdict: undefined, actions: [], phase: 0 })} className="rounded p-1 hover:bg-white/10"><X className="h-4 w-4" /></button>
        )}
      </div>
      <div className="flex gap-1 px-3 pt-2">
        {COUNCIL.map((m) => (
          <span key={m.id} title={`${m.zh} · ${m.name}`} className={`h-5 flex-1 rounded text-center text-[9px] font-bold leading-5 transition ${c.speaking === m.id ? 'scale-110 ring-2 ring-white' : c.lines.some((l) => l.memberId === m.id) ? '' : 'opacity-40'}`} style={{ background: m.color }}>
            {m.zh.slice(0, 2)}
          </span>
        ))}
      </div>
      <div ref={body} className="flex-1 space-y-2 overflow-y-auto px-3 py-2 text-[12px] leading-relaxed">
        {c.lines.length === 0 && <div className="text-slate-400">Members are walking to the conference room… waiting for the council answer (zero extra tokens: parsed from the final Stop message).</div>}
        {([1, 2, 3] as const).map((p) => {
          const ls = c.lines.filter((l) => l.phase === p);
          if (!ls.length) return null;
          return (
            <div key={p}>
              <div className={`mb-1 text-[11px] font-bold ${c.phase === p ? 'text-yellow-300' : 'text-slate-400'}`}>### {PHASES[p]}</div>
              {ls.map((l, i) => {
                const m = COUNCIL_BY_ID[l.memberId];
                return (
                  <div key={i} className={`mb-1 rounded-md px-2 py-1 ${c.speaking === l.memberId ? 'bg-white/10' : ''}`}>
                    <span className="font-bold" style={{ color: m?.color }}>[{m?.zh ?? l.memberId}]</span>：{l.text}
                  </div>
                );
              })}
            </div>
          );
        })}
        {c.verdict && (
          <div className="rounded-lg border border-emerald-400/40 bg-emerald-500/10 p-2">
            <div className="text-[11px] font-bold text-emerald-300">裁决 Verdict</div>
            <div>{c.verdict}</div>
            {c.actions.length > 0 && (
              <ol className="mt-1 list-decimal pl-5 text-emerald-100">
                {c.actions.map((x) => <li key={x}>{x}</li>)}
              </ol>
            )}
            <div className="mt-1 text-[10px] text-slate-400">Executor posts these on the Lead's Kanban board.</div>
          </div>
        )}
      </div>
    </div>
  );
}
