import { useOffice } from '../store/useOffice';
import { COUNCIL_BY_ID, ROLE_LABEL } from '../sim/roster';
import type { AnimState } from '../types';

export const STATE_COLOR: Record<AnimState, string> = {
  Idle: '#94a3b8', Walking: '#38bdf8', Running: '#f43f5e', SittingIdle: '#64748b', Typing: '#22c55e',
  WhiteboardPlanning: '#a855f7', Talking: '#eab308', HandingOff: '#06b6d4', WaitingApproval: '#f59e0b',
  Celebrating: '#ec4899', CoffeeBreak: '#b45309',
};

export function AgentBadge({ id }: { id: string }) {
  const a = useOffice((s) => s.agents[id]);
  const camera = useOffice((s) => s.camera);
  const selected = useOffice((s) => s.selectedId === id);
  const councilOn = useOffice((s) => s.council.active);
  if (!a || camera === 'walk') return null;
  if (councilOn && COUNCIL_BY_ID[id] && !a.speech) {
    // compact chip so 9 members around one table stay readable
    return (
      <div className="select-none whitespace-nowrap rounded-full px-1.5 py-[1px] text-[9px] font-bold text-white shadow" style={{ background: a.color, transform: 'translateY(-50%)' }}>
        {a.title}
      </div>
    );
  }
  const action = a.state === 'WaitingApproval' ? `⏳ ${a.detail ?? 'needs approval'}` : a.detail ?? (a.role === 'council' ? a.title : a.state === 'CoffeeBreak' ? 'coffee break' : a.state);
  return (
    <div
      className={`select-none whitespace-nowrap rounded-full border px-2 py-[3px] text-[10px] leading-tight text-white shadow-lg backdrop-blur-md transition ${selected ? 'border-white/70 bg-slate-900/85' : 'border-white/15 bg-slate-900/60'}`}
      style={{ transform: 'translateY(-50%)' }}
    >
      <div className="flex items-center gap-1.5">
        <span className={`h-2 w-2 rounded-full ${a.state === 'WaitingApproval' ? 'animate-pulse' : ''}`} style={{ background: STATE_COLOR[a.state] }} />
        <span className="font-semibold">{a.name}</span>
        <span className="rounded px-1 text-[8px] font-bold tracking-wider" style={{ background: a.color }}>
          {a.role === 'council' || a.role === 'routine' ? a.title.split(' · ')[0] : ROLE_LABEL[a.role]}
        </span>
      </div>
      {(a.detail || !['Idle', 'SittingIdle'].includes(a.state)) && <div className="mt-0.5 max-w-[190px] truncate font-mono text-[9px] text-slate-300">{action}</div>}
    </div>
  );
}

export function SpeechBubble({ id }: { id: string }) {
  const speech = useOffice((s) => s.agents[id]?.speech);
  const color = useOffice((s) => s.agents[id]?.color);
  if (!speech) return null;
  return (
    <div className="pointer-events-none w-max max-w-[280px] -translate-y-full rounded-xl border-2 bg-white px-3 py-2 text-[11px] leading-snug text-slate-800 shadow-xl" style={{ borderColor: color }}>
      {speech.length > 160 ? speech.slice(0, 158) + '…' : speech}
    </div>
  );
}
