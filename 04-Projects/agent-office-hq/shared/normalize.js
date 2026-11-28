// Shared hook-event normalizer (used by the Node server AND the browser demo).
// Accepts raw Claude Code hook stdin JSON or a custom runner payload and
// returns one flat NormalizedEvent. Pure function, no tokens, no I/O.

const KNOWN = new Set([
  'SessionStart', 'UserPromptSubmit', 'SubagentStart', 'PreToolUse', 'PostToolUse',
  'PermissionRequest', 'SubagentStop', 'Stop', 'Notification', 'SessionEnd',
  // custom (non-Claude) events for runners and the 9-Council
  'Say', 'Move', 'CouncilPhase', 'CouncilEnd',
]);

const FILE_TOOLS = new Set(['Read', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
let seq = 0;

function pick(obj, ...keys) {
  for (const k of keys) {
    const v = obj?.[k];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}

function short(s, n = 140) {
  if (typeof s !== 'string') return undefined;
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > n ? one.slice(0, n - 1) + '…' : one;
}

function stringifyResponse(r) {
  if (r == null) return '';
  if (typeof r === 'string') return r;
  try {
    if (typeof r.stdout === 'string') return r.stdout + '\n' + (r.stderr ?? '');
    if (typeof r.output === 'string') return r.output;
    return JSON.stringify(r);
  } catch {
    return '';
  }
}

/** Extract "N/M tests passed", "Tests: 3 failed, 57 passed, 60 total", "60 passed" … */
export function parseTestResult(text) {
  if (!text) return undefined;
  let m = text.match(/(\d+)\s*\/\s*(\d+)\s+tests?\s+passed/i);
  if (m) return { passed: +m[1], total: +m[2], failed: +m[2] - +m[1] };
  m = text.match(/Tests?:\s*(?:(\d+)\s+failed,\s*)?(\d+)\s+passed,\s*(\d+)\s+total/i);
  if (m) return { failed: +(m[1] ?? 0), passed: +m[2], total: +m[3] };
  m = text.match(/(\d+)\s+passed(?:[,\s]+(\d+)\s+failed)?/i);
  if (m) {
    const failed = +(m[2] ?? 0);
    return { passed: +m[1], failed, total: +m[1] + failed };
  }
  return undefined;
}

/**
 * @param {Record<string, any>} raw
 * @returns {import('./normalize').NormalizedEvent}
 */
export function normalizeEvent(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  let kind = pick(r, 'hook_event_name', 'hookEventName', 'event', 'type') ?? 'Custom';
  if (!KNOWN.has(kind)) kind = 'Custom';
  const input = r.tool_input && typeof r.tool_input === 'object' ? r.tool_input : {};
  const tool = pick(r, 'tool_name', 'tool');
  const sessionId = String(pick(r, 'session_id', 'sessionId') ?? 'local');

  // Sub-agent identity: Claude Code puts agent_id/agent_type on SubagentStart/Stop
  // (and on tool events fired inside a sub-agent). Custom runners may send `agent`.
  const agentId = String(
    pick(r, 'agent_id', 'agentId', 'agent') ?? (kind === 'SubagentStart' || kind === 'SubagentStop'
      ? pick(r, 'agent_type', 'subagent_type') ?? 'subagent'
      : 'lead'),
  );
  const agentType = pick(r, 'agent_type', 'subagent_type', 'role');

  const file = pick(input, 'file_path', 'notebook_path', 'path');
  const command = pick(input, 'command');
  const response = stringifyResponse(r.tool_response);
  let detail;
  if (tool) {
    if (FILE_TOOLS.has(tool) && file) detail = `${tool} ${file}`;
    else if (tool === 'Bash' && command) detail = `Bash ${short(command, 80)}`;
    else if (tool === 'Grep' || tool === 'Glob') detail = `${tool} ${short(pick(input, 'pattern') ?? '', 60)}`;
    else if (tool === 'Task' || tool === 'Agent') detail = `${tool} → ${pick(input, 'subagent_type') ?? 'agent'}: ${short(pick(input, 'description', 'prompt') ?? '', 60)}`;
    else if (tool === 'WebFetch' || tool === 'WebSearch') detail = `${tool} ${short(pick(input, 'url', 'query') ?? '', 70)}`;
    else if (tool === 'TodoWrite') detail = `TodoWrite (${Array.isArray(input.todos) ? input.todos.length : 0} items)`;
    else detail = tool;
  }
  const text = short(pick(r, 'text', 'prompt', 'message', 'last_assistant_message'), 400);
  // Full final message (Stop / SubagentStop) — lets the office replay a real 9-Council answer for free.
  const lastMsg = pick(r, 'last_assistant_message');
  const fullText = typeof lastMsg === 'string' ? lastMsg.slice(0, 20000) : undefined;
  const todos = Array.isArray(input.todos)
    ? input.todos.map((t) => ({ content: String(t.content ?? t.title ?? t), status: String(t.status ?? 'pending') }))
    : undefined;

  const ev = {
    id: `${Date.now().toString(36)}-${(seq++).toString(36)}`,
    ts: typeof r.ts === 'number' ? r.ts : Date.now(),
    kind,
    sessionId,
    agentId,
    agentType: agentType ? String(agentType) : undefined,
    agentName: pick(r, 'agent_name', 'name'),
    parentId: pick(r, 'parent_id', 'parentId'),
    priority: pick(r, 'priority') ?? (/(urgent|hotfix|critical|p0)/i.test(JSON.stringify(input)) ? 'high' : undefined),
    tool,
    detail,
    file,
    command,
    text,
    fullText,
    todos,
    target: pick(r, 'target'),
    phase: pick(r, 'phase'),
    test: kind === 'PostToolUse' && tool === 'Bash' ? parseTestResult(response) : undefined,
    ok: r.tool_response && typeof r.tool_response === 'object' && 'success' in r.tool_response ? !!r.tool_response.success : undefined,
    spawnType: (tool === 'Task' || tool === 'Agent') ? pick(input, 'subagent_type') : undefined,
    spawnDescription: (tool === 'Task' || tool === 'Agent') ? short(pick(input, 'description', 'prompt') ?? '', 120) : undefined,
  };
  for (const k of Object.keys(ev)) if (ev[k] === undefined) delete ev[k];
  return ev;
}
