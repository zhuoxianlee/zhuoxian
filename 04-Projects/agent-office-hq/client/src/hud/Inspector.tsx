import { useEffect, useState } from 'react';
import { Activity, CalendarClock, FileCode2, GitBranch, ListTree, MapPin, MessageSquare, Play, Terminal, X } from 'lucide-react';
import { fireRoutine, loadRoutines } from '../sim/routines';
import { useOffice } from '../store/useOffice';
import { ROLE_LABEL } from '../sim/roster';
import { SPOTS, ROOMS } from '../world/layout';
import { runtime } from '../sim/runtime';
import { STATE_COLOR } from './AgentBadge';
import type { Agent } from '../types';

const KIND_COLOR: Record<string, string> = {
  prompt: 'text-sky-300', tool: 'text-slate-200', spawn: 'text-violet-300', handoff: 'text-cyan-300',
  pass: 'text-emerald-300', fail: 'text-rose-300', approval: 'text-amber-300', council: 'text-yellow-300', stop: 'text-slate-400', session: 'text-slate-400',
};

function time(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour12: false });
}

function Tree({ agents, selected, onPick }: { agents: Agent[]; selected?: string; onPick: (id: string) => void }) {
  const lead = agents.find((a) => a.id === 'lead');
  const kids = agents.filter((a) => a.id !== 'lead' && (a.parentId === 'lead' || a.active));
  const idle = agents.filter((a) => a.id !== 'lead' && !kids.includes(a));
  const row = (a: Agent, depth: number) => (
    <button key={a.id} onClick={() => onPick(a.id)} className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-white/10 ${selected === a.id ? 'bg-white/15' : ''}`} style={{ paddingLeft: 8 + depth * 14 }}>
      {depth > 0 && <span className="text-slate-500">└</span>}
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: STATE_COLOR[a.state] }} />
      <span className="font-semibold">{a.name}</span>
      <span className="truncate text-[10px] text-slate-400">{a.role === 'council' ? a.title : a.title}</span>
      <span className="ml-auto shrink-0 text-[10px] text-slate-500">{a.state}</span>
    </button>
  );
  return (
    <div className="space-y-0.5">
      {lead && row(lead, 0)}
      {kids.map((k) => row(k, 1))}
      {idle.length > 0 && <div className="px-2 pt-2 text-[10px] uppercase tracking-wider text-slate-500">Available</div>}
      {idle.map((k) => row(k, 0))}
    </div>
  );
}

function RoutineCard({ agentId }: { agentId: string }) {
  const r = useOffice((s) => s.routines.find((x) => x.agentId === agentId));
  const source = useOffice((s) => s.routineSource);
  const note = useOffice((s) => s.routineNote);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  if (!r) return null;
  const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' }) : '—');
  return (
    <section className="space-y-2 rounded-lg border border-white/10 bg-white/5 p-2">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"><CalendarClock className="h-3 w-3" />Routine</div>
      <div className="grid grid-cols-2 gap-1 text-[11px]">
        <span className="text-slate-400">Schedule</span><span>{r.schedule}</span>
        <span className="text-slate-400">Status</span><span>{r.live ? (r.enabled ? 'Active' : 'Paused') : 'Default office'}</span>
        {r.live && (<><span className="text-slate-400">Last run</span><span>{fmt(r.lastRun?.firedAt)} {r.lastRun?.status ? `· ${r.lastRun.status.replace(/^ROUTINE_RUN_STATUS_/, '').toLowerCase()}` : ''}</span></>)}
        {r.live && (<><span className="text-slate-400">Next run</span><span>{r.enabled ? fmt(r.nextRunAt) : '—'}</span></>)}
      </div>
      <details className="text-[11px] text-slate-300">
        <summary className="cursor-pointer text-slate-400">Job description</summary>
        <div className="mt-1 max-h-40 overflow-y-auto whitespace-pre-wrap">{r.job}</div>
      </details>
      {!r.live && (
        <button onClick={() => void loadRoutines(true)} disabled={source === 'loading'} className="w-full rounded-md bg-sky-500/80 px-2 py-1.5 text-xs font-semibold hover:bg-sky-500 disabled:opacity-50">
          {source === 'loading' ? 'Loading…' : 'Load my scheduled tasks'}
        </button>
      )}
      {note && !r.live && <div className="text-[11px] text-amber-200">{note}</div>}
      {r.live && r.triggerId && !confirm && (
        <button onClick={() => { setConfirm(true); setMsg(undefined); }} className="flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-600/80 px-2 py-1.5 text-xs font-semibold hover:bg-emerald-600">
          <Play className="h-3.5 w-3.5" /> Run now
        </button>
      )}
      {confirm && (
        <div className="space-y-1.5 rounded-md bg-black/30 p-2 text-[11px]">
          <div>Run <b>{r.name}</b> now? It runs in the cloud on your account and reports where it normally does.</div>
          <div className="flex gap-1.5">
            <button disabled={busy} onClick={async () => { setBusy(true); const res = await fireRoutine(r.k); setBusy(false); setConfirm(false); setMsg({ ok: res.ok, text: res.message }); }} className="flex-1 rounded bg-emerald-600 px-2 py-1 font-semibold disabled:opacity-50">{busy ? 'Starting…' : 'Yes, run it'}</button>
            <button disabled={busy} onClick={() => setConfirm(false)} className="flex-1 rounded bg-white/10 px-2 py-1">Cancel</button>
          </div>
        </div>
      )}
      {msg && <div className={`text-[11px] ${msg.ok ? 'text-emerald-300' : 'text-amber-200'}`}>{msg.text}</div>}
    </section>
  );
}

function AgentView({ a }: { a: Agent }) {
  const agents = useOffice((s) => s.agents);
  const select = useOffice((s) => s.select);
  const flyTo = useOffice((s) => s.flyTo);
  const parent = a.parentId ? agents[a.parentId] : undefined;
  const children = Object.values(agents).filter((x) => x.parentId === a.id);
  const spot = SPOTS[a.goal.spotId];
  const station = a.stationId ? SPOTS[a.stationId] : undefined;
  const pick = (id: string) => {
    select(id);
    const rt = runtime.get(id);
    if (rt) flyTo(rt.x, rt.z, 7, 0.8);
  };
  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold" style={{ background: a.color }}>
          {a.name[0]}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-base font-bold">{a.name}</div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="rounded px-1 text-[9px] font-bold" style={{ background: a.color }}>{a.role === 'council' ? 'COUNCIL' : ROLE_LABEL[a.role]}</span>
            {a.title}
          </div>
        </div>
        <button onClick={() => select(undefined)} className="rounded p-1 hover:bg-white/10"><X className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-white/5 p-2">
          <div className="text-[10px] uppercase text-slate-500">State</div>
          <div className="flex items-center gap-1.5 font-semibold"><span className="h-2 w-2 rounded-full" style={{ background: STATE_COLOR[a.state] }} />{a.state}</div>
        </div>
        <div className="rounded-lg bg-white/5 p-2">
          <div className="text-[10px] uppercase text-slate-500">Current station</div>
          <div className="flex items-center gap-1 truncate font-semibold"><MapPin className="h-3 w-3 shrink-0" />{spot?.label ?? a.goal.spotId}</div>
        </div>
      </div>
      {station && <div className="text-[11px] text-slate-400">Workplace: {station.label}</div>}
      {a.id !== 'lead' && (
        <button onClick={() => useOffice.getState().set({ askTarget: a.id })} className="flex w-full items-center justify-center gap-1.5 rounded-md bg-sky-500/80 px-2 py-1.5 text-xs font-semibold hover:bg-sky-500">
          <MessageSquare className="h-3.5 w-3.5" /> Ask {a.name}
        </button>
      )}
      {a.role === 'routine' && <RoutineCard agentId={a.id} />}
      {(a.detail || a.task) && (
        <div className="rounded-lg border border-white/10 bg-black/30 p-2 font-mono">
          {a.task && <div className="mb-1 font-sans text-amber-200">▸ {a.task}</div>}
          {a.detail && <div className="flex items-center gap-1.5 text-cyan-300"><Terminal className="h-3 w-3" />{a.detail}</div>}
        </div>
      )}
      {a.speech && <div className="rounded-lg bg-white/10 p-2 text-[11px] leading-relaxed">“{a.speech}”</div>}

      <section>
        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"><GitBranch className="h-3 w-3" />Agent tree</div>
        {parent && <button onClick={() => pick(parent.id)} className="block text-slate-300 hover:underline">↑ {parent.name} ({parent.title})</button>}
        <div className="pl-3 font-semibold">● {a.name}</div>
        {children.map((c) => (
          <button key={c.id} onClick={() => pick(c.id)} className="block pl-6 text-slate-300 hover:underline">└ {c.name} · {c.state}</button>
        ))}
        {!parent && !children.length && <div className="text-slate-500">no parent / children</div>}
      </section>

      <section>
        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"><FileCode2 className="h-3 w-3" />Files touched ({a.files.length})</div>
        {a.files.length ? (
          <div className="space-y-0.5 font-mono text-[11px]">
            {a.files.slice(0, 10).map((f) => (
              <div key={f.path} className="flex gap-2 truncate"><span className={f.mode === 'edit' ? 'text-amber-300' : 'text-slate-500'}>{f.mode === 'edit' ? 'M' : 'R'}</span>{f.path}</div>
            ))}
          </div>
        ) : <div className="text-slate-500">none yet</div>}
      </section>

      <section>
        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"><Activity className="h-3 w-3" />Tool-call stream</div>
        <div className="max-h-56 space-y-1 overflow-y-auto pr-1 font-mono text-[11px]">
          {a.calls.length ? a.calls.map((c) => (
            <div key={c.id} className="flex items-start gap-2">
              <span className={c.status === 'running' ? 'text-amber-300' : c.status === 'failed' ? 'text-rose-400' : 'text-emerald-400'}>{c.status === 'running' ? '◌' : c.status === 'failed' ? '✕' : '✓'}</span>
              <span className="text-slate-500">{time(c.ts)}</span>
              <span className="break-all">{c.detail ?? c.tool}</span>
            </div>
          )) : <div className="font-sans text-slate-500">no tool calls yet</div>}
        </div>
      </section>
    </div>
  );
}

export function Inspector() {
  const selectedId = useOffice((s) => s.selectedId);
  const a = useOffice((s) => (s.selectedId ? s.agents[s.selectedId] : undefined));
  const feed = useOffice((s) => s.feed);
  const agentsMap = useOffice((s) => s.agents);
  const order = useOffice((s) => s.order);
  const room = useOffice((s) => s.selectedRoom);
  const select = useOffice((s) => s.select);
  const flyTo = useOffice((s) => s.flyTo);
  const [tab, setTab] = useState<'agent' | 'feed' | 'team'>('feed');
  useEffect(() => {
    if (selectedId) setTab('agent');
  }, [selectedId]);
  const agents = order.map((id) => agentsMap[id]).filter(Boolean);
  const roomInfo = room ? ROOMS.find((r) => r.id === room) : undefined;
  const inRoom = roomInfo ? agents.filter((x) => SPOTS[x.goal.spotId]?.room === roomInfo.id) : [];

  return (
    <aside className="pointer-events-auto absolute bottom-3 right-3 top-3 hidden w-[350px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-slate-900/60 text-white shadow-2xl backdrop-blur-xl md:flex">
      <div className="flex border-b border-white/10 text-xs font-semibold">
        {(['agent', 'feed', 'team'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2.5 capitalize ${tab === t ? 'border-b-2 border-sky-400 text-white' : 'text-slate-400 hover:text-white'}`}>
            {t === 'agent' ? 'Inspector' : t === 'feed' ? 'Task Feed' : 'Team Tree'}
          </button>
        ))}
      </div>
      {roomInfo && (
        <div className="border-b border-white/10 bg-sky-500/10 px-3 py-2 text-xs">
          <div className="font-semibold">📍 {roomInfo.name}</div>
          <div className="text-slate-300">{inRoom.length ? inRoom.map((x) => x.name).join(', ') : 'empty'}</div>
        </div>
      )}
      <div className="flex-1 overflow-y-auto p-3">
        {tab === 'agent' && (a ? <AgentView a={a} /> : <div className="text-xs text-slate-400">Click an agent in the office (or in Team Tree) to inspect its live tool calls, files and sub-agents.</div>)}
        {tab === 'feed' && (
          <div className="space-y-1.5 font-mono text-[11px]">
            {feed.length === 0 && <div className="font-sans text-xs text-slate-400">No events yet. Start Claude Code with the hooks installed, or press <b>Run Live Multi-Agent Demo</b>.</div>}
            {feed.map((f) => (
              <button key={f.id} onClick={() => agentsMap[f.agentId] && select(f.agentId)} className="flex w-full items-start gap-2 text-left hover:bg-white/5">
                <span className="shrink-0 text-slate-500">{time(f.ts)}</span>
                <span className="shrink-0 font-sans font-semibold" style={{ color: agentsMap[f.agentId]?.color ?? '#94a3b8' }}>{agentsMap[f.agentId]?.name ?? f.agentId}</span>
                <span className={`break-all ${KIND_COLOR[f.kind] ?? 'text-slate-300'}`}>{f.text}</span>
              </button>
            ))}
          </div>
        )}
        {tab === 'team' && (
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"><ListTree className="h-3 w-3" />Lead → sub-agents</div>
            <Tree agents={agents} selected={selectedId} onPick={(id) => {
              select(id);
              const rt = runtime.get(id);
              if (rt) flyTo(rt.x, rt.z, 7, 0.8);
            }} />
          </div>
        )}
      </div>
    </aside>
  );
}
