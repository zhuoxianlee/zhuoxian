// "Ask the office": a viewer types a question, Claude plans it, the Lead splits it across sub-agents,
// each agent works through its steps in 3D, then the Lead answers. Inside a claude.ai artifact this
// uses the `sample` capability (the viewer's own Claude); elsewhere it falls back to an offline plan.
import { useOffice, type MissionAssignment } from '../store/useOffice';
import { celebrate } from './director';
import { emit, onReset, playSteps, resetOffice } from './demoPlayer';
import type { Step } from './scenarios';
import { parseCouncilMarkdown } from './councilParser';
import { COUNCIL, COUNCIL_BY_SHORT } from './roster';
import { attachmentContext } from '../lib/docText';

interface SampleOpts { signal?: AbortSignal; modelTier?: 'quick' | 'default' | 'complex'; cache?: boolean }
type SampleFn = ((input: string, opts?: SampleOpts) => Promise<{ text: string; truncated: boolean }>) & {
  json: <T>(input: string, opts?: SampleOpts) => Promise<T>;
};
declare global {
  interface Window {
    claude?: { use(name: string): Promise<unknown> };
  }
}

let samplerPromise: Promise<SampleFn | null> | undefined;
/** Resolves Claude's `sample` capability, or null outside a claude.ai artifact viewer. */
export function getSampler(): Promise<SampleFn | null> {
  if (!samplerPromise) {
    samplerPromise = window.claude?.use
      ? window.claude.use('sample').then((s) => (s as SampleFn | null) ?? null).catch(() => null)
      : Promise.resolve(null);
  }
  return samplerPromise;
}

let ctl: AbortController | undefined;
onReset(() => {
  ctl?.abort();
  const m = useOffice.getState().mission;
  if (m.status === 'thinking' || m.status === 'running') useOffice.getState().setMission({ status: 'idle' });
});

const ERROR_COPY: Record<string, string> = {
  not_granted: 'Claude access was not allowed for this page. Reload the page to be asked again.',
  sampling_disabled: 'Claude is not available for this account.',
  rate_limited: 'Too many requests right now. Wait a minute and try again.',
  session_expired: 'Your session expired. Sign in to claude.ai again.',
  refused: 'Claude declined this request. Try rephrasing it.',
  invalid_json: 'The plan came back in the wrong format. Press Send again.',
  prompt_too_large: 'The question is too long. Shorten it.',
};
const errText = (e: unknown) => {
  const code = (e as { code?: string })?.code ?? 'upstream_error';
  return ERROR_COPY[code] ?? 'Claude could not be reached. Try again.';
};

// ── plan shape (what Claude returns) ─────────────────────────────
interface PlanStep { tool: string; target: string; output?: string }
interface PlanAssignment { role: string; task: string; priority?: string; steps: PlanStep[]; result: string }
interface Plan { summary: string; todos: string[]; assignments: PlanAssignment[]; final: string }

const TOOLS = new Set(['WebSearch', 'WebFetch', 'Read', 'Grep', 'Glob', 'Edit', 'Write', 'Bash']);
const str = (v: unknown, n: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Plan role → office agent id: council shorts ("facts"), full ids, routine ids; anything else becomes a new sub-agent. */
function agentIdFor(role: string): string {
  if (role === 'integrator' || role === 'lead') return 'council-executor';
  if (COUNCIL_BY_SHORT[role]) return COUNCIL_BY_SHORT[role].id;
  if (useOffice.getState().agents[role]) return role;
  const r = useOffice.getState().routines.find((x) => x.agentId === role || x.agentId === `routine-${role}`);
  return r ? r.agentId : role;
}

function cleanPlan(raw: unknown): Plan {
  const r = (raw ?? {}) as Record<string, unknown>;
  const list = Array.isArray(r.assignments) ? r.assignments : [];
  const seen = new Set<string>();
  const assignments: PlanAssignment[] = [];
  for (const a0 of list.slice(0, 5)) {
    const a = (a0 ?? {}) as Record<string, unknown>;
    let role = str(a.role, 32).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'specialist';
    role = agentIdFor(role);
    if (seen.has(role)) continue;
    seen.add(role);
    const steps = (Array.isArray(a.steps) ? a.steps : []).slice(0, 4).map((s0) => {
      const s = (s0 ?? {}) as Record<string, unknown>;
      const tool = TOOLS.has(String(s.tool)) ? String(s.tool) : 'Read';
      return { tool, target: str(s.target, 90) || 'notes.md', output: s.output ? str(s.output, 120) : undefined };
    });
    if (!steps.length) steps.push({ tool: 'Read', target: 'brief.md', output: undefined });
    assignments.push({ role, task: str(a.task, 90) || 'Work on part of the task', priority: a.priority === 'high' ? 'high' : 'normal', steps, result: str(a.result, 420) || 'Done.' });
  }
  const todos = (Array.isArray(r.todos) ? r.todos : []).slice(0, 6).map((t) => str(t, 70)).filter(Boolean);
  return {
    summary: str(r.summary, 200) || 'Split the work across the team.',
    todos: todos.length ? todos : assignments.map((a) => a.task),
    assignments,
    final: String(r.final ?? '').trim().slice(0, 4000) || assignments.map((a) => `• ${a.result}`).join('\n'),
  };
}

function teamPrompt(q: string, target?: string) {
  const st = useOffice.getState();
  const staff = COUNCIL.filter((c) => c.id !== 'lead')
    .map((c) => `- ${c.short}: ${c.zh} ${c.name} — ${c.specialty}`)
    .join('\n');
  const routines = st.routines
    .map((r) => `- ${r.agentId}: ${r.name} (${r.zh}, routine agent) — ${r.job.replace(/\s+/g, ' ').slice(0, 220)}`)
    .join('\n');
  const t = target ? st.agents[target] : undefined;
  const tr = target ? st.routines.find((r) => r.agentId === target) : undefined;
  const Q = '"""';
  const focus = t
    ? `\nThe user addressed ${t.name} directly. Give the main assignment to role "${COUNCIL.find((c) => c.id === target)?.short ?? target}"; add at most 2 helpers.` +
      (tr ? `\n${t.name}'s full job description (follow it as far as you can without web access):\n${Q}\n${tr.job.slice(0, 6000)}\n${Q}` : '') +
      '\n'
    : '';
  return `You are 决策整合者 (Decision Integrator), the lead of the user's AI office shown in 3D. The user asked:
${Q}
${q.slice(0, 4000)}
${Q}
${focus}
Split the work across 2-4 of your employees, let each do its part, then answer the user yourself.

Council employees (role id: who — strengths):
${staff}

Routine agents (role id: name — job). Use one only when the question is about its area:
${routines}

You may add at most ONE new specialist with a short kebab-case id only if nobody above fits.

Reply with only this JSON:
{"summary": "one-sentence plan",
 "todos": ["3-6 short plan items"],
 "assignments": [
   {"role": "facts", "task": "what this employee does, at most 12 words", "priority": "high" or "normal",
    "steps": [{"tool": "WebSearch|WebFetch|Read|Grep|Edit|Write|Bash", "target": "search query, file path or shell command", "output": "optional one-line result"}],
    "result": "what this employee found or produced: 1-3 concrete sentences"}
 ],
 "final": "the complete answer to the user"}

Rules:
- 2-4 steps per employee; steps illustrate how they work (you cannot really browse or run code). When documents are attached, the employee reading them uses "Read" with the document's file name.
- "final": clear and simple words, short bullet points, a concrete example when the logic is complex; for hard terms explain each hard word first, then what it means in context; at most 300 words.
- Base answers on the attached documents when there are any, and cite page/slide numbers. Say plainly when a fact may be outdated or uncertain.
- Investment questions: end "final" with "仅供学习与参考，非投资建议。" and never give buy/sell orders.
- Write summary, todos, task, result and final in the same language as the user's question (mixed Chinese/English is fine); keep tool names in English.${attachmentContext(st.attachments)}`;
}

function councilPrompt(q: string) {
  return `${attachmentContext(useOffice.getState().attachments, 50_000)}\n\n启动"决策推演委员会"（Claude 9-Council）推演这个议题：
"""
${q.slice(0, 4000)}
"""
9 位视角分化的 Agent 按三阶段推演，最后收敛为务实的行动决策。你不能联网：事实研究员只用你已知的资料，标明【事实】【推论】【未知】，并说明数据可能过时。
每位 Agent 写 60-120 字，有推理链，Agent 之间要真实对抗（反方挑战者必须点名反驳前面某位）。难懂的专业词第一次出现时括号内用简单话解释。语言跟随议题。
严格按这个 Markdown 格式输出，成员名必须一字不差：

# 🏛️ Claude 9-Council：<议题一句话>

### 1. 本质与基准
- **[第一性思考者]**：...
- **[事实研究员]**：
  - 【事实】...
  - 【推论】...
  - 【未知】...

### 2. 多维推演与对抗
- **[扩张派]**：...
- **[机会分析师]**：...
- **[风险审查员]**：...（止损线：...）
- **[反方挑战者]**：...
- **[普通人]**：...

### 3. 最终定案与执行动线
- **[决策整合者·战略裁决]**：
  - 裁决：...
  - 主攻：... ／ 放弃：...
  - 采纳 / 否决：...
- **[执行者·第一步动作]**：
  1. ...
  2. ...
  3. ...

涉及投资/法律/财务时，结尾加一行：本推演仅供决策参考，不构成投资或法律建议。`;
}

function offlinePlan(q: string): Plan {
  const topic = q.length > 60 ? q.slice(0, 57) + '…' : q;
  return {
    summary: `Offline sketch for: ${topic}`,
    todos: ['Collect facts', 'Build the analysis', 'Draft the answer', 'Check 3 times'],
    assignments: [
      { role: 'council-facts', task: 'Collect facts and definitions', priority: 'high', steps: [{ tool: 'WebSearch', target: topic }, { tool: 'Read', target: 'sources/notes.md' }], result: 'Would gather sources and key definitions here.' },
      { role: 'council-opportunity', task: 'Build the model or calculation', steps: [{ tool: 'Edit', target: 'analysis/model.py' }, { tool: 'Bash', target: 'python analysis/model.py' }], result: 'Would run the numbers here.' },
      { role: 'council-executor', task: 'Turn findings into a clear write-up', steps: [{ tool: 'Write', target: 'report/answer.md' }], result: 'Would draft the answer layout here.' },
      { role: 'council-risk', task: 'Fact-check three times', steps: [{ tool: 'Grep', target: 'source:' }, { tool: 'Bash', target: 'npm test' }], result: 'Would verify every claim here.' },
    ],
    final: 'This is an offline simulation: open this page as a claude.ai artifact (and allow Claude when asked) to get a real answer from the team.',
  };
}

// ── turn a plan into office events ───────────────────────────────
function stepEvents(p: Plan, sid: string): { steps: Step[]; total: number } {
  const S: Step[] = [];
  const add = (t: number, ev: Record<string, unknown>) => S.push({ t, ev: { session_id: sid, ...ev } });
  const todos = p.todos.map((content, i) => ({ content, status: i === 0 ? 'in_progress' : 'pending' }));
  add(0, { hook_event_name: 'PreToolUse', tool_name: 'TodoWrite', tool_input: { todos } });
  add(3.5, { hook_event_name: 'PostToolUse', tool_name: 'TodoWrite', tool_input: { todos } });
  add(4.5, { hook_event_name: 'Move', target: 'presenter' });
  p.assignments.forEach((a, i) => {
    const t = 5.5 + i * 1.2;
    add(t, { hook_event_name: 'PreToolUse', tool_name: 'Task', tool_input: { subagent_type: a.role, description: a.task } });
    add(t + 0.4, { hook_event_name: 'SubagentStart', agent_id: a.role, agent_type: a.role, priority: a.priority, text: a.task });
  });
  const kickoff = 5.5 + p.assignments.length * 1.2 + 10;
  add(kickoff, { hook_event_name: 'Say', agent_id: 'lead', text: p.summary });
  const work = kickoff + 4;
  add(work + 1, { hook_event_name: 'Move', target: 'desk' });
  let end = work;
  p.assignments.forEach((a, i) => {
    let t = work + i * 0.7;
    const who = { agent_id: a.role, agent_type: a.role };
    for (const st of a.steps) {
      const input =
        st.tool === 'Bash' ? { command: st.target }
        : st.tool === 'WebSearch' ? { query: st.target }
        : st.tool === 'WebFetch' ? { url: st.target }
        : st.tool === 'Grep' || st.tool === 'Glob' ? { pattern: st.target }
        : { file_path: st.target };
      add(t, { hook_event_name: 'PreToolUse', ...who, tool_name: st.tool, tool_input: input });
      add(t + 4.5, { hook_event_name: 'PostToolUse', ...who, tool_name: st.tool, tool_input: input, tool_response: st.output ? { stdout: st.output, stderr: '' } : { success: true } });
      t += 6;
    }
    add(t + 0.5, { hook_event_name: 'SubagentStop', ...who, last_assistant_message: a.result });
    add(t + 0.8, { hook_event_name: 'Say', ...who, text: a.result });
    const role = a.role;
    S.push({ t: t + 0.6, fn: () => markDone(role) });
    end = Math.max(end, t + 1);
  });
  const stop = end + 14;
  add(stop, { hook_event_name: 'Stop', last_assistant_message: p.final.slice(0, 400) });
  add(stop + 0.4, { hook_event_name: 'Say', agent_id: 'lead', text: p.final.slice(0, 160) });
  S.push({ t: stop + 0.5, fn: () => { useOffice.getState().setMission({ status: 'done', final: p.final }); celebrate('Mission complete — team celebrates 🎉'); } });
  return { steps: S, total: stop + 6 };
}

function markDone(role: string) {
  const m = useOffice.getState().mission;
  useOffice.getState().setMission({ assignments: m.assignments.map((a) => (a.role === role ? { ...a, done: true } : a)) });
}

/** Ask the team: plan with Claude, then act it out in the office. `target` = an employee the user addressed. */
export async function askTeam(question: string, target?: string) {
  const q = question.trim();
  if (!q) return;
  resetOffice();
  const st = useOffice.getState();
  const sid = `mission-${Date.now().toString(36)}`;
  st.setMission({ status: 'thinking', mode: 'team', question: q, summary: undefined, assignments: [], final: undefined, error: undefined, offline: false, startedAt: Date.now() });
  st.set({ demo: 'mission', demoProgress: 0 });
  await emit({ hook_event_name: 'SessionStart', session_id: sid, source: 'startup' });
  await emit({ hook_event_name: 'UserPromptSubmit', session_id: sid, prompt: q });

  const sample = await getSampler();
  let plan: Plan;
  if (!sample) {
    plan = offlinePlan(q);
    useOffice.getState().setMission({ offline: true });
  } else {
    ctl = new AbortController();
    const mine = ctl;
    try {
      plan = cleanPlan(await sample.json(teamPrompt(q, target), { signal: mine.signal }));
      if (!plan.assignments.length) throw { code: 'invalid_json' };
    } catch (e) {
      if ((e as { code?: string })?.code === 'cancelled' || mine.signal.aborted) return;
      useOffice.getState().setMission({ status: 'error', error: errText(e) });
      useOffice.getState().set({ demo: null });
      return;
    }
    if (mine.signal.aborted) return;
  }
  const assignments: MissionAssignment[] = plan.assignments.map((a) => ({ role: a.role, task: a.task, result: a.result, done: false }));
  useOffice.getState().setMission({ status: 'running', summary: plan.summary, assignments });
  const { steps, total } = stepEvents(plan, sid);
  playSteps('mission', steps, total);
}

/** Ask the 9-Council: members walk in while Claude deliberates, then each speaks their part. */
export async function askCouncil(question: string) {
  const q = question.trim();
  if (!q) return;
  const sample = await getSampler();
  if (!sample) {
    useOffice.getState().setMission({ status: 'error', mode: 'council', question: q, error: 'The 9-Council needs Claude. Open this page as a claude.ai artifact, or try "Convene 9-Council" for the built-in example.' });
    return;
  }
  resetOffice();
  const sid = `council-${Date.now().toString(36)}`;
  useOffice.getState().setMission({ status: 'thinking', mode: 'council', question: q, assignments: [], final: undefined, error: undefined, offline: false, startedAt: Date.now() });
  useOffice.getState().set({ demo: 'mission', demoProgress: 0 });
  await emit({ hook_event_name: 'SessionStart', session_id: sid, source: 'startup' });
  await emit({ hook_event_name: 'UserPromptSubmit', session_id: sid, prompt: `/council ${q}` });
  ctl = new AbortController();
  const mine = ctl;
  try {
    const { text } = await sample(councilPrompt(q), { signal: mine.signal });
    if (mine.signal.aborted) return;
    const parsed = parseCouncilMarkdown(text);
    if (parsed.lines.length < 3) throw { code: 'invalid_json' };
    await emit({ hook_event_name: 'Stop', session_id: sid, last_assistant_message: text });
    useOffice.getState().setMission({ status: 'running', final: text });
    const secs = 8 + parsed.lines.reduce((n, l) => n + Math.min(8.5, Math.max(3.2, 1.8 + (l.text.length + l.sub.join(' ').length) * 0.055)) + 0.5, 0);
    playSteps('mission', [{ t: secs, fn: () => useOffice.getState().setMission({ status: 'done' }) }], secs + 1);
  } catch (e) {
    if ((e as { code?: string })?.code === 'cancelled' || mine.signal.aborted) return;
    useOffice.getState().setMission({ status: 'error', error: errText(e) });
    useOffice.getState().set({ demo: null });
  }
}
