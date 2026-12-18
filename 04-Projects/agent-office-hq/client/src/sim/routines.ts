// Routine Wing: your scheduled Claude tasks, read live through the "Claude Code Remote" connector
// (list_triggers) and started on request (fire_trigger). Without the connector the offices show defaults.
import { useOffice, setCurrentRoutines, defaultRoutines, type RoutineInfo } from '../store/useOffice';
import { ROUTINE_DEFAULTS } from './roster';
import { notifyRoutineFired } from './director';

export const ROUTINE_SERVER = 'Claude Code Remote';

interface McpLike {
  callTool(server: string, tool: string, input?: unknown, opts?: unknown): Promise<{ payload?: unknown }>;
}
interface PermsLike {
  state(name: string): Promise<string>;
}

let mcpPromise: Promise<McpLike | null> | undefined;
export function getMcp(): Promise<McpLike | null> {
  if (!mcpPromise) {
    mcpPromise = window.claude?.use
      ? window.claude.use('mcp').then((m) => (m as McpLike | null) ?? null).catch(() => null)
      : Promise.resolve(null);
  }
  return mcpPromise;
}

const MCP_COPY: Record<string, string> = {
  server_not_connected: `Add the ${ROUTINE_SERVER} connector in claude.ai Settings → Connectors to see your routines.`,
  needs_reauth: `Reconnect ${ROUTINE_SERVER} in claude.ai Settings → Connectors.`,
  not_in_manifest: 'Access to your scheduled tasks was not allowed for this page.',
  approval_required: 'Access to your scheduled tasks needs your approval. Press the button again.',
  blocked_by_policy: 'Your organization blocks this tool.',
  selection_required: `Choose which ${ROUTINE_SERVER} connector to use when claude.ai asks.`,
  server_unavailable: 'The scheduler did not answer. Try again in a minute.',
  tool_error: 'The scheduler reported an error.',
};
const mcpErr = (e: unknown) => MCP_COPY[(e as { code?: string })?.code ?? ''] ?? 'Could not reach your scheduled tasks. Try again.';

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "CRON_TZ=Asia/Kuala_Lumpur 47 17 * * 1-5" → "Weekdays 17:47 (Kuala Lumpur)". */
export function humanCron(expr?: string): string {
  if (!expr) return 'On request';
  let tz = 'UTC';
  let body = expr.trim();
  const m = body.match(/^CRON_TZ=(\S+)\s+(.*)$/);
  if (m) {
    tz = m[1].split('/').pop()!.replace(/_/g, ' ');
    body = m[2];
  }
  const [min, hour, dom, mon, dow] = body.split(/\s+/);
  if (!/^\d+$/.test(min ?? '') || !/^\d+$/.test(hour ?? '')) {
    if (hour === '*' && /^\d+$/.test(min ?? '')) return 'Hourly';
    return body;
  }
  const time = `${hour.padStart(2, '0')}:${min.padStart(2, '0')}`;
  let days = 'Daily';
  if (dom !== '*' || mon !== '*') days = 'Monthly';
  else if (dow === '1-5') days = 'Weekdays';
  else if (dow === '0,6' || dow === '6,0') days = 'Weekends';
  else if (dow && dow !== '*') days = dow.split(',').map((d) => DAY[Number(d) % 7] ?? d).join('/');
  return `${days} ${time} (${tz})`;
}

interface Trigger {
  id: string;
  name: string;
  cron?: string;
  runOnce?: string;
  enabled: boolean;
  next?: string;
  last?: { status: string; firedAt?: string; finishedAt?: string };
  prompt?: string;
}

function parseTriggers(payload: unknown): Trigger[] {
  const p = payload as Record<string, unknown> | unknown[];
  const list = Array.isArray(p) ? p : Array.isArray((p as Record<string, unknown>)?.data) ? ((p as Record<string, unknown>).data as unknown[]) : Array.isArray((p as Record<string, unknown>)?.triggers) ? ((p as Record<string, unknown>).triggers as unknown[]) : [];
  return list
    .map((t0) => {
      const t = (t0 ?? {}) as Record<string, any>;
      const lr = t.last_run as Record<string, string> | undefined;
      return {
        id: String(t.id ?? ''),
        name: String(t.name ?? 'Routine'),
        cron: t.cron_expression ? String(t.cron_expression) : undefined,
        runOnce: t.run_once_at ? String(t.run_once_at) : undefined,
        enabled: t.enabled !== false,
        next: t.next_run_at ? String(t.next_run_at) : undefined,
        last: lr ? { status: String(lr.status ?? ''), firedAt: lr.fired_at, finishedAt: lr.finished_at } : undefined,
        prompt: typeof t.derived_state?.prompt === 'string' ? t.derived_state.prompt : typeof t.prompt === 'string' ? t.prompt : undefined,
      } as Trigger;
    })
    .filter((t) => t.id.startsWith('trig_'));
}

/** Put each scheduled task into the office whose default it matches; leftovers fill free offices. */
function assign(triggers: Trigger[]): RoutineInfo[] {
  const sorted = [...triggers].sort((a, b) => Number(b.enabled) - Number(a.enabled));
  const used = new Set<string>();
  const slot: (Trigger | undefined)[] = ROUTINE_DEFAULTS.map((d) => {
    const t = sorted.find((x) => !used.has(x.id) && d.match.test(`${x.name} ${x.prompt?.slice(0, 200) ?? ''}`));
    if (t) used.add(t.id);
    return t;
  });
  for (const t of sorted) {
    if (used.has(t.id)) continue;
    const free = slot.findIndex((x) => !x);
    if (free < 0) break;
    slot[free] = t;
    used.add(t.id);
  }
  return ROUTINE_DEFAULTS.map((d, k) => {
    const t = slot[k];
    if (!t) return { k, agentId: d.id, name: d.name, zh: d.zh, color: d.color, job: d.job, schedule: d.schedule, enabled: false, live: false };
    return {
      k, agentId: d.id, name: t.name, zh: d.match.test(t.name) ? d.zh : '例行任务', color: d.color,
      job: (t.prompt ?? d.job).slice(0, 6000), schedule: t.runOnce ? 'Once' : humanCron(t.cron),
      enabled: t.enabled, live: true, triggerId: t.id, nextRunAt: t.next, lastRun: t.last,
    };
  });
}

function apply(routines: RoutineInfo[]) {
  setCurrentRoutines(routines);
  const st = useOffice.getState();
  st.set({ routines });
  for (const r of routines) {
    const a = st.agents[r.agentId];
    if (a) st.patchAgent(r.agentId, { name: r.name, title: `${r.zh} · Routine`, color: r.color, look: { ...a.look, top: r.color } });
  }
}

/** Read your scheduled tasks. `ask` = the viewer pressed the button (the first call may show a consent prompt). */
export async function loadRoutines(ask: boolean) {
  const st = useOffice.getState();
  const mcp = await getMcp();
  if (!mcp) {
    st.set({ routineSource: 'unavailable', routineNote: 'Open this page on claude.ai to load your scheduled tasks.' });
    return;
  }
  if (!ask) {
    // only load silently when the viewer already allowed the connector
    const perms = (await window.claude?.use('permissions').catch(() => null)) as PermsLike | null;
    const state = await perms?.state(`mcp:${ROUTINE_SERVER}`).catch(() => 'unavailable');
    if (state !== 'granted') return;
  }
  st.set({ routineSource: 'loading', routineNote: undefined });
  try {
    const res = await mcp.callTool(ROUTINE_SERVER, 'list_triggers', { limit: 50 }, { cache: { staleTime: 60_000, gcTime: 600_000 } });
    const triggers = parseTriggers(res.payload);
    apply(assign(triggers));
    useOffice.getState().set({
      routineSource: 'live',
      routineNote: triggers.length ? (triggers.length > 6 ? `Showing 6 of ${triggers.length} scheduled tasks.` : undefined) : 'You have no scheduled tasks yet, so the offices show defaults.',
    });
  } catch (e) {
    useOffice.getState().set({ routineSource: 'unavailable', routineNote: mcpErr(e) });
  }
}

/** Start a routine now. The run happens in the cloud; its result arrives where that routine normally delivers it. */
export async function fireRoutine(k: number): Promise<{ ok: boolean; message: string }> {
  const r = useOffice.getState().routines.find((x) => x.k === k);
  if (!r?.triggerId) return { ok: false, message: 'Load your scheduled tasks first.' };
  const mcp = await getMcp();
  if (!mcp) return { ok: false, message: 'Open this page on claude.ai to run routines.' };
  try {
    await mcp.callTool(ROUTINE_SERVER, 'fire_trigger', { trigger_id: r.triggerId }, { cache: false });
    const now = Date.now();
    useOffice.getState().set({ routines: useOffice.getState().routines.map((x) => (x.k === k ? { ...x, firedAt: now } : x)) });
    notifyRoutineFired(r.agentId, r.name);
    return { ok: true, message: `${r.name} started. Its result arrives where this routine normally reports (Claude app / notification).` };
  } catch (e) {
    const code = (e as { code?: string })?.code;
    const unsure = code === 'server_unavailable' || code === 'upstream_error';
    return { ok: false, message: unsure ? 'No answer from the scheduler: the run may have started. Check your Claude app before pressing Run again.' : mcpErr(e) };
  }
}

export function resetRoutinesToDefault() {
  apply(defaultRoutines());
  useOffice.getState().set({ routineSource: 'default', routineNote: undefined });
}
