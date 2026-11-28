// Director: turns normalized hook events into office behaviour (walk, sit, type, hand off …).
import { normalizeEvent } from '@shared/normalize.js';
import type { NormalizedEvent } from '@shared/normalize.js';
import type { Agent, AnimState, MoveMode } from '../types';
import { SPOTS, SPOT_LIST, STATIONS, type SpotGroup } from '../world/layout';
import { makeAgent, useOffice } from '../store/useOffice';
import { COUNCIL, COUNCIL_BY_ID, ROLE_COLORS, TEAM, councilMemberFromHeading, guessRole, lookFor } from './roster';
import { runtime } from './runtime';
import { parseCouncilMarkdown } from './councilParser';

const S = () => useOffice.getState();
const TEAM_IDS = new Set(TEAM.map((t) => t.id));
const isRoutine = (id: string) => S().agents[id]?.role === 'routine';

// ── timers & arrival hooks ────────────────────────────────────
const timers = new Set<ReturnType<typeof setTimeout>>();
export function later(ms: number, fn: () => void) {
  const t = setTimeout(() => {
    timers.delete(t);
    fn();
  }, ms);
  timers.add(t);
  return t;
}
const arrivals = new Map<string, { seq: number; fn: () => void }>();
/** Called by the agent controller when it reaches its goal. */
export function notifyArrived(id: string, seq: number) {
  const h = arrivals.get(id);
  if (h && h.seq === seq) {
    arrivals.delete(id);
    h.fn();
  }
}
const tokens = new Map<string, number>();
const touch = (id: string) => {
  const n = (tokens.get(id) ?? 0) + 1;
  tokens.set(id, n);
  return n;
};
const fresh = (id: string, tok: number) => tokens.get(id) === tok;

const speechTokens = new Map<string, number>();
const aliases = new Map<string, string>();
let spawnCount = 0;
let lastPassAt = 0;
let councilPending = false;

export function resetDirector() {
  timers.forEach(clearTimeout);
  timers.clear();
  arrivals.clear();
  tokens.clear();
  aliases.clear();
  speechTokens.clear();
  runtime.clear();
  spawnCount = 0;
  lastPassAt = 0;
  councilPending = false;
  S().reset();
}

// ── movement helpers ──────────────────────────────────────────
function go(id: string, spotId: string, arrive: AnimState, mode: MoveMode = 'walk', then?: () => void): boolean {
  const ok = S().setGoal(id, spotId, arrive, mode);
  if (!ok) return false;
  const seq = S().agents[id].goal.seq;
  if (then) arrivals.set(id, { seq, fn: then });
  else arrivals.delete(id);
  return true;
}

function freeSpot(group: SpotGroup | SpotGroup[], selfId: string, random = false): string | undefined {
  const groups = Array.isArray(group) ? group : [group];
  const occ = S().occupancy;
  const list = SPOT_LIST.filter((s) => groups.includes(s.group) && (!occ[s.id] || occ[s.id] === selfId));
  if (!list.length) return undefined;
  return random ? list[Math.floor(Math.random() * list.length)].id : list[0].id;
}

function setOverride(id: string, state: AnimState | undefined, ms?: number) {
  S().patchAgent(id, { override: state });
  if (state && ms) {
    const tok = touch(id);
    later(ms, () => {
      if (fresh(id, tok) && S().agents[id]?.override === state) S().patchAgent(id, { override: undefined });
    });
  }
}

function assignStation(role: Agent['role']): string | undefined {
  const taken = new Set(Object.values(S().agents).map((a) => a.stationId).filter(Boolean));
  const free = STATIONS.filter((s) => !taken.has(s.id) && s.dept !== 'lead');
  const dept = role === 'generic' || role === 'council' ? 'any' : role;
  return (free.find((s) => s.dept === dept) ?? free.find((s) => s.dept === 'any') ?? free[0])?.id;
}

function goDesk(id: string, arrive: AnimState, mode: MoveMode = 'walk') {
  const a = S().agents[id];
  if (!a) return;
  let st = a.stationId;
  if (!st) {
    st = assignStation(a.role);
    if (!st) return goLounge(id);
    S().patchAgent(id, { stationId: st });
  }
  if (a.goal.spotId === st) {
    S().setArrive(id, arrive);
    if (a.override && a.override !== 'WaitingApproval') S().patchAgent(id, { override: undefined });
  } else go(id, st, arrive, mode);
}

function goLounge(id: string, arrive: AnimState = 'CoffeeBreak') {
  const spot = freeSpot('lounge', id, true);
  if (spot) go(id, spot, arrive);
}

function leaveOffice(id: string) {
  S().patchAgent(id, { leaving: true, active: false });
  S().set({ occupancy: Object.fromEntries(Object.entries(S().occupancy).filter(([, v]) => v !== id)) });
  // the exit is a shared spot: bypass occupancy
  const a = S().agents[id];
  if (!a) return;
  const seq = Date.now();
  S().patchAgent(id, { goal: { spotId: 'exit', arrive: 'Idle', mode: 'walk', seq } });
  arrivals.set(id, { seq, fn: () => later(400, () => S().removeAgent(id)) });
}

function feed(agentId: string, kind: string, text: string) {
  S().pushFeed({ ts: Date.now(), agentId, kind, text });
}

// ── agent resolution ──────────────────────────────────────────
function prettify(s: string) {
  return s.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function resolve(e: NormalizedEvent): string {
  if (e.agentId === 'lead') return 'lead';
  const al = aliases.get(e.agentId);
  if (al && S().agents[al]) return al;
  if (S().agents[e.agentId]) return e.agentId;
  const dyn = `sub-${e.agentId}`.slice(0, 40);
  if (S().agents[dyn]) return dyn;

  const cm = COUNCIL_BY_ID[e.agentId];
  if (cm) {
    spawnCouncilMember(cm.id, 0);
    return cm.id;
  }
  const role = guessRole(e.agentType ?? e.agentId);
  // live Claude Code sub-agents map onto the council employee with that specialty
  const member = COUNCIL.find((c) => c.maps === role && c.id !== 'lead');
  const roster = member && S().agents[member.id] && !S().agents[member.id].active ? S().agents[member.id] : undefined;
  if (roster) {
    aliases.set(e.agentId, roster.id);
    return roster.id;
  }
  // brand-new dynamic sub-agent → own look + free desk
  spawnCount++;
  const id = `sub-${e.agentId}`.slice(0, 40);
  const station = assignStation(role);
  const home = station ?? freeSpot('lounge', id) ?? 'spawn-lounge';
  const sp = SPOTS['spawn-lounge'];
  const agent = makeAgent(
    {
      id, role, home, station,
      name: e.agentName ?? `${prettify(e.agentType ?? 'Sub-agent')} #${spawnCount}`,
      title: prettify(e.agentType ?? 'Sub-agent'),
      look: lookFor(id, role),
    },
    { spawn: [sp.x + (Math.random() - 0.5), sp.z + (Math.random() - 0.5)], parentId: 'lead', color: ROLE_COLORS[role] },
  );
  agent.goal = { ...agent.goal, arrive: 'SittingIdle' };
  S().addAgent(agent);
  aliases.set(e.agentId, id);
  feed(id, 'spawn', `${agent.name} joined → ${station ? SPOTS[station].label : 'lounge'}`);
  return id;
}

// ── event handling ────────────────────────────────────────────
export function applyRaw(raw: Record<string, unknown>) {
  applyEvent(normalizeEvent(raw));
}

const TEST_CMD = /(test|vitest|jest|playwright|pytest|mocha|cargo test|go test)/i;

export function applyEvent(e: NormalizedEvent) {
  const st = S();
  switch (e.kind) {
    case 'SessionStart': {
      goDesk('lead', 'SittingIdle');
      feed('lead', 'session', `Session started (${e.sessionId.slice(0, 8)})`);
      return;
    }
    case 'UserPromptSubmit': {
      st.set({ prompt: e.text });
      feed('lead', 'prompt', `“${e.text ?? ''}”`);
      touch('lead');
      if (e.text && /(council|委员会|推演)/i.test(e.text)) {
        conveneCouncil(e.text.replace(/^\/\S*council\S*\s*/i, '').trim() || e.text);
        return;
      }
      const tok = touch('lead');
      go('lead', 'whiteboard', 'WhiteboardPlanning', 'walk', () =>
        later(4500, () => fresh('lead', tok) && goDesk('lead', 'SittingIdle')),
      );
      return;
    }
    case 'SubagentStart': {
      const id = resolve(e);
      const a = S().agents[id];
      S().patchAgent(id, { active: true, parentId: a.parentId ?? 'lead', task: e.text ?? e.spawnDescription ?? a.task });
      feed(id, 'spawn', `${a.name} started${e.agentType ? ` (${e.agentType})` : ''}`);
      touch(id);
      const mode: MoveMode = e.priority === 'high' ? 'run' : 'walk';
      const lead = S().agents.lead;
      const leadInConf = lead && SPOTS[lead.goal.spotId]?.room === 'conference';
      const chair = leadInConf ? freeSpot(['conference', 'standing'], id) : undefined;
      if (chair) go(id, chair, 'Talking', mode);
      else goDesk(id, 'SittingIdle', mode);
      return;
    }
    case 'PreToolUse': {
      const id = resolve(e);
      const a = S().agents[id];
      touch(id);
      if (S().approvals.some((x) => x.agentId === id)) S().resolveApproval(id);
      const calls = [{ id: e.id, ts: e.ts, kind: e.kind, tool: e.tool, detail: e.detail, status: 'running' as const }, ...a.calls].slice(0, 60);
      const files = e.file
        ? [{ path: e.file, mode: (e.tool === 'Read' ? 'read' : 'edit') as 'read' | 'edit' }, ...a.files.filter((f) => f.path !== e.file)].slice(0, 30)
        : a.files;
      S().patchAgent(id, { tool: e.tool, detail: e.detail, file: e.file, command: e.command, calls, files, override: a.override === 'WaitingApproval' ? undefined : a.override, active: id === 'lead' ? a.active : true });
      feed(id, 'tool', e.detail ?? e.tool ?? 'tool');
      if (e.tool === 'Bash' && e.command && TEST_CMD.test(e.command)) S().setQa({ status: 'running', command: e.command, passed: 0, failed: 0 });

      if (e.tool === 'TodoWrite') {
        if (e.todos) S().set({ plan: e.todos });
        go(id, id === 'lead' ? 'whiteboard' : (a.stationId ?? 'whiteboard'), 'WhiteboardPlanning');
      } else if (e.tool === 'Task' || e.tool === 'Agent') {
        setOverride(id, 'Talking', 2600);
      } else if (e.tool === 'AskUserQuestion') {
        setOverride(id, 'WaitingApproval');
        S().addApproval({ id: e.id, agentId: id, tool: e.tool, detail: e.text ?? 'Question for you', ts: e.ts });
      } else {
        goDesk(id, 'Typing', e.priority === 'high' ? 'run' : 'walk');
      }
      return;
    }
    case 'PostToolUse': {
      const id = resolve(e);
      // real order is PreToolUse → PermissionRequest → (approved) → PostToolUse, so clear the approval here
      if (S().approvals.some((x) => x.agentId === id)) S().resolveApproval(id);
      if (S().agents[id]?.override === 'WaitingApproval') S().patchAgent(id, { override: undefined });
      const a = S().agents[id];
      const idx = a.calls.findIndex((c) => c.status === 'running' && (!e.tool || c.tool === e.tool));
      if (idx >= 0) {
        const calls = a.calls.slice();
        calls[idx] = { ...calls[idx], status: e.ok === false ? 'failed' : 'done' };
        S().patchAgent(id, { calls });
      }
      const tok = touch(id);
      if (e.test) {
        const failed = e.test.failed > 0;
        S().setQa({ status: failed ? 'failed' : 'passed', passed: e.test.passed, failed: e.test.failed, total: e.test.total });
        feed(id, failed ? 'fail' : 'pass', `${e.test.passed}/${e.test.total} tests passed`);
        if (!failed) {
          lastPassAt = Date.now();
          S().patchAgent(id, { override: 'Celebrating' });
          later(2400, () => S().agents[id]?.override === 'Celebrating' && S().patchAgent(id, { override: undefined }));
        }
      }
      if (e.tool === 'TodoWrite') {
        later(2500, () => fresh(id, tok) && goDesk(id, 'SittingIdle'));
      } else {
        later(900, () => {
          if (fresh(id, tok) && S().agents[id]?.goal.arrive === 'Typing') S().setArrive(id, 'SittingIdle');
        });
      }
      return;
    }
    case 'PermissionRequest': {
      const id = resolve(e);
      touch(id);
      S().patchAgent(id, { override: 'WaitingApproval', tool: e.tool, detail: e.detail, command: e.command });
      S().addApproval({ id: e.id, agentId: id, tool: e.tool, detail: e.detail, ts: e.ts });
      feed(id, 'approval', `needs approval: ${e.detail ?? e.tool}`);
      return;
    }
    case 'SubagentStop': {
      const id = resolve(e);
      const a = S().agents[id];
      for (const [k, v] of aliases) if (v === id) aliases.delete(k);
      S().patchAgent(id, { active: false, tool: undefined, detail: 'Handing off results', command: undefined, override: undefined });
      S().resolveApproval(id);
      feed(id, 'handoff', `${a.name} finished → handing off to Lead`);
      handoff(id);
      return;
    }
    case 'Stop': {
      const id = e.agentId === 'lead' ? 'lead' : resolve(e);
      S().patchAgent(id, { tool: undefined, detail: undefined, command: undefined });
      const parsed = e.fullText ? parseCouncilMarkdown(e.fullText) : undefined;
      const isCouncil = !!parsed && parsed.lines.length >= 3;
      feed(id, 'stop', isCouncil ? `9-Council answer received (${parsed!.lines.length} members) → replaying` : e.text ? `Done: ${e.text.slice(0, 140)}` : 'Turn finished');
      if (isCouncil && parsed) {
        playCouncil(parsed.lines, parsed.topic);
        return;
      }
      if (councilPending) dismissCouncil(0);
      goDesk(id, 'SittingIdle');
      if (Date.now() - lastPassAt < 180_000) celebrate();
      return;
    }
    case 'Say': {
      const id = resolve(e);
      speak(id, e.text ?? '…', e.phase ? (Number(e.phase) as 1 | 2 | 3) : undefined);
      return;
    }
    case 'Move': {
      const id = resolve(e);
      touch(id);
      const t = e.target ?? 'lounge';
      if (t === 'lounge') goLounge(id);
      else if (t === 'desk') goDesk(id, 'SittingIdle');
      else if (t === 'exit') leaveOffice(id);
      else if (SPOTS[t]) go(id, t, SPOTS[t].group === 'whiteboard' ? 'WhiteboardPlanning' : SPOTS[t].seat ? 'SittingIdle' : 'Talking');
      return;
    }
    case 'CouncilPhase': {
      S().setCouncil({ phase: (Number(e.phase) || 0) as 0 | 1 | 2 | 3 });
      return;
    }
    case 'CouncilEnd': {
      dismissCouncil(0);
      return;
    }
    default:
      if (e.text) feed(e.agentId, e.kind.toLowerCase(), e.text);
  }
}

// ── composite behaviours ──────────────────────────────────────
function handoff(id: string) {
  const lead = S().agents.lead;
  const leadRoom = lead ? SPOTS[lead.goal.spotId]?.room : undefined;
  const target =
    leadRoom === 'conference' ? freeSpot(['conference', 'standing'], id) : freeSpot('visitor', id) ?? freeSpot('standing', id);
  const done = () => {
    S().patchAgent(id, { override: 'HandingOff', detail: 'Delivered results to Lead' });
    if (lead) setOverride('lead', 'Talking', 2200);
    later(2300, () => {
      S().patchAgent(id, { override: undefined, detail: undefined });
      if (TEAM_IDS.has(id) || isRoutine(id)) goLounge(id);
      else {
        goLounge(id);
        later(25_000, () => S().agents[id] && !S().agents[id].active && leaveOffice(id));
      }
    });
  };
  if (!target || !go(id, target, 'Idle', 'handoff', done)) goLounge(id);
}

export function celebrate(message = 'Build & tests green — team celebrates 🎉') {
  const ids = Object.values(S().agents).filter((a) => a.role !== 'routine' && !a.leaving).map((a) => a.id);
  for (const id of ids) {
    S().patchAgent(id, { override: 'Celebrating' });
    touch(id);
  }
  feed('lead', 'pass', message);
  later(3600, () => {
    for (const id of ids) {
      const a = S().agents[id];
      if (!a) continue;
      S().patchAgent(id, { override: undefined });
      if (id !== 'lead' && !a.active) (Math.random() < 0.5 ? goLounge(id) : goDesk(id, 'SittingIdle'));
    }
  });
}

function speak(id: string, text: string, phase?: 1 | 2 | 3) {
  const a = S().agents[id];
  if (!a) return 0;
  const dur = Math.min(8500, Math.max(3200, 1800 + text.length * 55));
  const tok = touch(id);
  const sTok = (speechTokens.get(id) ?? 0) + 1;
  speechTokens.set(id, sTok);
  S().patchAgent(id, { speech: text, override: 'Talking' });
  if (COUNCIL_BY_ID[id] && S().council.active) {
    const c = S().council;
    const member = COUNCIL_BY_ID[id];
    S().setCouncil({ speaking: id, lines: [...c.lines, { memberId: id, phase: phase ?? member?.phase ?? 2, text }] });
  }
  later(dur, () => {
    if (speechTokens.get(id) !== sTok) return;
    S().patchAgent(id, fresh(id, tok) ? { speech: undefined, override: undefined } : { speech: undefined });
    if (S().council.speaking === id) S().setCouncil({ speaking: undefined });
  });
  return dur;
}

// ── 9-Council integration ─────────────────────────────────────
function spawnCouncilMember(memberId: string, delay: number) {
  const m = COUNCIL_BY_ID[memberId];
  if (!m || S().agents[m.id]) return;
  later(delay, () => {
    if (S().agents[m.id]) return;
    const exit = SPOTS.exit;
    const seat = !S().occupancy[m.seat] ? m.seat : freeSpot(['conference', 'standing', 'presenter'], m.id) ?? freeSpot('lounge', m.id) ?? m.seat;
    const sp = SPOTS[seat];
    const agent = makeAgent(m, {
      color: m.color,
      parentId: 'lead',
      active: true,
      councilSeat: seat,
      task: `${m.zh} · ${m.name}`,
      spawn: [exit.x + (Math.random() - 0.5) * 1.6, exit.z - Math.random() * 0.3],
    });
    agent.goal = { spotId: seat, arrive: sp?.seat ? 'SittingIdle' : 'Idle', mode: 'walk', seq: agent.goal.seq };
    S().addAgent(agent);
  });
}

export function conveneCouncil(topic: string) {
  councilPending = true;
  S().setCouncil({ active: true, topic, phase: 0, lines: [], speaking: undefined, verdict: undefined, actions: [] });
  feed('lead', 'council', `Convening the 9-Council: ${topic}`);
  // free the chamber's seats of anyone who is not a council member
  for (const m of COUNCIL) {
    const holder = S().occupancy[m.seat];
    if (holder && !COUNCIL_BY_ID[holder]) goLounge(holder);
  }
  COUNCIL.forEach((m, i) => {
    if (!S().agents[m.id]) return spawnCouncilMember(m.id, i * 380);
    later(i * 300, () => {
      const seat = !S().occupancy[m.seat] || S().occupancy[m.seat] === m.id ? m.seat : freeSpot(['conference', 'standing', 'presenter'], m.id);
      touch(m.id);
      if (seat) go(m.id, seat, SPOTS[seat].seat ? 'SittingIdle' : 'Idle');
      S().patchAgent(m.id, { active: true, councilSeat: seat });
    });
  });
}

export function playCouncil(lines: { memberId: string; phase: 1 | 2 | 3; text: string; sub?: string[] }[], topic?: string) {
  if (!councilPending || COUNCIL.some((m) => !S().agents[m.id])) conveneCouncil(topic ?? S().council.topic ?? 'Council');
  councilPending = false;
  if (topic) S().setCouncil({ topic });
  let t = COUNCIL.some((m) => runtime.get(m.id)?.moving !== false) ? 6000 : 800;
  let phase = 0;
  for (const l of lines) {
    if (l.phase !== phase) {
      phase = l.phase;
      const p = phase as 1 | 2 | 3;
      later(t, () => {
        S().setCouncil({ phase: p });
        feed('lead', 'council', `Phase ${p}: ${['', '本质与基准', '多维推演与对抗', '最终定案与执行动线'][p]}`);
      });
      t += 900;
    }
    const full = [l.text, ...(l.sub ?? [])].filter(Boolean).join(' ');
    const dur = Math.min(8500, Math.max(3200, 1800 + full.length * 55));
    later(t, () => speak(l.memberId, full, l.phase));
    t += dur + 350;
  }
  const integ = lines.find((l) => l.memberId === 'lead');
  const exec = lines.find((l) => l.memberId === 'council-executor');
  later(t, () => {
    const verdict = integ?.sub?.find((s) => /裁决|verdict/i.test(s)) ?? integ?.text;
    const actions = (exec?.sub?.length ? exec.sub : exec?.text ? [exec.text] : []).map((s) => s.replace(/^\d+[.)、]\s*/, ''));
    S().setCouncil({ verdict, actions, speaking: undefined });
    feed('lead', 'council', `Verdict: ${verdict ?? '—'}`);
    if (actions.length) S().set({ plan: actions.map((content) => ({ content, status: 'pending' })) });
    // Executor posts the action items on the Lead's Kanban board
    if (S().agents['council-executor']) {
      go('council-executor', 'whiteboard', 'WhiteboardPlanning', 'walk', () =>
        later(5000, () => S().agents['council-executor'] && goDesk('council-executor', 'SittingIdle')),
      );
    }
    dismissCouncil(9_000);
  });
}

function dismissCouncil(afterMs: number) {
  councilPending = false;
  later(afterMs, () => {
    for (const m of COUNCIL) {
      if (!S().agents[m.id] || (m.id === 'council-executor' && S().agents[m.id].goal.spotId === 'whiteboard')) continue;
      later(Math.random() * 2500, () => {
        S().patchAgent(m.id, { active: false, councilSeat: undefined });
        goDesk(m.id, Math.random() < 0.3 ? 'Typing' : 'SittingIdle');
      });
    }
    later(3000, () => S().setCouncil({ active: false, speaking: undefined }));
  });
}

/** A routine was started from its office: the agent hurries to the desk and works for a while. */
export function notifyRoutineFired(id: string, name: string) {
  if (!S().agents[id]) return;
  const tok = touch(id);
  S().patchAgent(id, { active: true, detail: `Running routine: ${name}`, task: name });
  goDesk(id, 'Typing', 'run');
  feed(id, 'spawn', `${name} started (cloud run)`);
  later(120_000, () => {
    if (!fresh(id, tok)) return;
    S().patchAgent(id, { active: false, detail: undefined });
    S().setArrive(id, 'SittingIdle');
  });
}

// ── ambient life: staff take coffee breaks and drift back to their desks ──
let ambient: ReturnType<typeof setInterval> | undefined;
export function startAmbient() {
  if (ambient) return;
  ambient = setInterval(() => {
    const st = S();
    if (st.demo || st.council.active) return;
    const calm = (a: Agent) => !a.active && !a.leaving && !a.override && runtime.get(a.id)?.moving === false;
    const inLounge = Object.values(st.agents).filter((a) => calm(a) && SPOTS[a.goal.spotId]?.group === 'lounge');
    const atDesk = Object.values(st.agents).filter((a) => calm(a) && a.id !== 'lead' && a.goal.spotId === a.stationId);
    const r = Math.random();
    if (inLounge.length && r < 0.45) {
      const a = inLounge[Math.floor(Math.random() * inLounge.length)];
      if (a.stationId) goDesk(a.id, Math.random() < 0.4 ? 'Typing' : 'SittingIdle');
      else goLounge(a.id);
    } else if (atDesk.length && inLounge.length < 3 && r < 0.75) {
      const a = atDesk[Math.floor(Math.random() * atDesk.length)];
      goLounge(a.id, Math.random() < 0.75 ? 'CoffeeBreak' : 'Idle');
    } else if (atDesk.length) {
      const a = atDesk[Math.floor(Math.random() * atDesk.length)];
      S().setArrive(a.id, a.goal.arrive === 'Typing' ? 'SittingIdle' : 'Typing');
    }
  }, 6500);
}

export { councilMemberFromHeading };
