// Built-in replays. Each step is a raw hook payload (exactly what Claude Code would POST),
// so the demo exercises the same normalizer → director pipeline as a live session.
/** A replay step: a raw hook payload to emit, and/or a local callback, at `t` seconds. */
export interface Step { t: number; ev?: Record<string, unknown>; fn?: () => void }

const SID = 'demo-feature-build';
const pre = (t: number, agent: string, tool: string, input: Record<string, unknown>): Step => ({
  t, ev: { hook_event_name: 'PreToolUse', session_id: SID, ...(agent === 'lead' ? {} : { agent_id: agent, agent_type: agent }), tool_name: tool, tool_input: input },
});
const post = (t: number, agent: string, tool: string, input: Record<string, unknown>, response: unknown = { success: true }): Step => ({
  t, ev: { hook_event_name: 'PostToolUse', session_id: SID, ...(agent === 'lead' ? {} : { agent_id: agent, agent_type: agent }), tool_name: tool, tool_input: input, tool_response: response },
});
const ev = (t: number, e: Record<string, unknown>): Step => ({ t, ev: { session_id: SID, ...e } });

const todos = [
  { content: 'Schema: add priority enum (low|med|high)', status: 'in_progress' },
  { content: 'API: accept + sort by priority', status: 'pending' },
  { content: 'UI: priority badge + form select', status: 'pending' },
  { content: 'Tests: priority regression suite', status: 'pending' },
  { content: 'Review + ship', status: 'pending' },
];

export const FEATURE_BUILD: Step[] = [
  ev(0, { hook_event_name: 'SessionStart', source: 'startup' }),
  ev(1, { hook_event_name: 'UserPromptSubmit', prompt: 'Add priority levels to the To-Do app' }),
  pre(2.5, 'lead', 'TodoWrite', { todos }),
  post(9, 'lead', 'TodoWrite', { todos }),
  ev(10, { hook_event_name: 'Move', target: 'presenter' }),
  pre(11, 'lead', 'Task', { subagent_type: 'backend', description: 'URGENT: priority column + API sorting' }),
  ev(11.5, { hook_event_name: 'SubagentStart', agent_id: 'backend', agent_type: 'backend', priority: 'high', text: 'Add priority column, migration and API sorting' }),
  pre(12.2, 'lead', 'Task', { subagent_type: 'frontend', description: 'Priority badge + form select' }),
  ev(12.7, { hook_event_name: 'SubagentStart', agent_id: 'frontend', agent_type: 'frontend', text: 'Priority badge on TodoItem + select in TodoForm' }),
  pre(13.4, 'lead', 'Task', { subagent_type: 'qa', description: 'Regression suite for priority levels' }),
  ev(13.9, { hook_event_name: 'SubagentStart', agent_id: 'qa', agent_type: 'qa', text: 'Write priority tests and run the full suite' }),
  ev(25, { hook_event_name: 'Say', agent_id: 'lead', text: 'Backend owns schema + API, Frontend the badge + form, QA the regression suite. Go!' }),

  pre(29, 'backend', 'Read', { file_path: 'server/db/schema.ts' }),
  pre(29.5, 'frontend', 'Read', { file_path: 'src/types/todo.ts' }),
  pre(30, 'qa', 'Read', { file_path: 'tests/todo.spec.ts' }),
  ev(30.5, { hook_event_name: 'Move', target: 'desk' }),
  pre(32, 'lead', 'Read', { file_path: 'docs/architecture.md' }),
  post(36, 'lead', 'Read', { file_path: 'docs/architecture.md' }),

  post(38, 'backend', 'Read', { file_path: 'server/db/schema.ts' }),
  pre(39, 'backend', 'Edit', { file_path: 'server/db/schema.ts', old_string: 'title: text', new_string: "title: text,\n  priority: priorityEnum('priority').default('med')" }),
  post(38.5, 'frontend', 'Read', { file_path: 'src/types/todo.ts' }),
  pre(39.5, 'frontend', 'Edit', { file_path: 'src/types/todo.ts', old_string: 'done: boolean', new_string: "done: boolean;\n  priority: 'low' | 'med' | 'high'" }),
  post(40, 'qa', 'Read', { file_path: 'tests/todo.spec.ts' }),
  pre(41, 'qa', 'Write', { file_path: 'tests/priority.spec.ts', content: '…' }),

  post(44, 'backend', 'Edit', { file_path: 'server/db/schema.ts' }),
  pre(45, 'backend', 'Edit', { file_path: 'server/routes/todos.ts', old_string: 'orderBy(todos.createdAt)', new_string: 'orderBy(priorityRank, todos.createdAt)' }),
  post(44.5, 'frontend', 'Edit', { file_path: 'src/types/todo.ts' }),
  pre(45.5, 'frontend', 'Edit', { file_path: 'src/components/TodoItem.tsx', old_string: '<span>{todo.title}</span>', new_string: '<PriorityBadge level={todo.priority} /><span>{todo.title}</span>' }),
  pre(46, 'lead', 'Grep', { pattern: 'priority', path: 'src' }),
  post(47.5, 'lead', 'Grep', { pattern: 'priority' }),
  post(48, 'qa', 'Write', { file_path: 'tests/priority.spec.ts' }),
  pre(49, 'qa', 'Bash', { command: 'npx playwright test --project=chromium' }),
  ev(49.4, { hook_event_name: 'PermissionRequest', agent_id: 'qa', agent_type: 'qa', tool_name: 'Bash', tool_input: { command: 'npx playwright test --project=chromium' } }),

  post(50, 'backend', 'Edit', { file_path: 'server/routes/todos.ts' }),
  pre(51, 'backend', 'Bash', { command: 'npm run test:api' }),
  post(50.5, 'frontend', 'Edit', { file_path: 'src/components/TodoItem.tsx' }),
  pre(51.5, 'frontend', 'Edit', { file_path: 'src/components/TodoForm.tsx', old_string: '</form>', new_string: '<PrioritySelect />\n</form>' }),
  post(55, 'backend', 'Bash', { command: 'npm run test:api' }, { stdout: 'Tests: 24 passed, 24 total', stderr: '' }),
  post(56.5, 'frontend', 'Edit', { file_path: 'src/components/TodoForm.tsx' }),
  pre(57, 'frontend', 'Bash', { command: 'npm run lint' }),
  ev(57.5, { hook_event_name: 'SubagentStop', agent_id: 'backend', agent_type: 'backend', last_assistant_message: 'Schema + API sorting done, 24/24 API tests green.' }),
  post(60, 'frontend', 'Bash', { command: 'npm run lint' }, { stdout: '✔ 0 problems', stderr: '' }),
  post(61, 'qa', 'Bash', { command: 'npx playwright test --project=chromium' }, { stdout: 'Running 12 tests using 4 workers\n  12 passed (9.8s)', stderr: '' }),
  ev(62, { hook_event_name: 'SubagentStop', agent_id: 'frontend', agent_type: 'frontend', last_assistant_message: 'Badge + select shipped, lint clean.' }),
  pre(62.5, 'qa', 'Bash', { command: 'npm test -- --run' }),
  pre(63, 'lead', 'Bash', { command: 'git diff --stat' }),
  post(64.5, 'lead', 'Bash', { command: 'git diff --stat' }, { stdout: ' 7 files changed, 214 insertions(+), 9 deletions(-)', stderr: '' }),
  post(67, 'qa', 'Bash', { command: 'npm test -- --run' }, { stdout: '✓ 60/60 tests passed (8 files) in 4.21s', stderr: '' }),
  ev(69, { hook_event_name: 'SubagentStop', agent_id: 'qa', agent_type: 'qa', last_assistant_message: 'All 60 tests pass, including 12 new priority tests.' }),
  ev(88, { hook_event_name: 'Stop', last_assistant_message: 'Priority levels shipped: schema, API sorting, UI badge + select — 60/60 tests green.' }),
];

// ── 9-Council demo: the lead runs /anthropic-skills:council; the office replays the answer for free ──
export const COUNCIL_TOPIC = '这周就上线 To-Do 的 priority levels 吗？';

export const COUNCIL_MARKDOWN = `# 🏛️ Claude 9-Council：${COUNCIL_TOPIC}

### 1. 本质与基准
- **[第一性思考者]**：Priority 的本质不是"三种颜色"，而是帮用户决定"下一件先做什么"。去掉装饰，只剩一个排序字段 + 默认排序规则。
- **[事实研究员]**：
  - 【事实】代码已完成：schema、API 排序、UI badge，60/60 tests passed（来源：本次 QA 运行，今天）。
  - 【推论】改动 7 个文件、214 行，属于小型、可回滚的改动。
  - 【未知】有多少用户真的会用 priority？目前没有使用数据。

### 2. 多维推演与对抗
- **[扩张派]**：先上线 priority，下一步就能做"智能排序"和"今日 Top 3"，这是从 to-do list 变成 planning tool 的杠杆点。
- **[机会分析师]**：不上线的代价（Cost of Inaction，指"不做"损失的东西）：已完成的代码会过期，merge conflict 风险每周上升；上线收益是用户留存可能提升 3–8%（推论）。
- **[风险审查员]**：最坏情况是旧数据没有 priority 导致列表排序错乱。止损线：上线 48 小时内错误率 > 1% 或排序投诉 ≥ 3 条就关 feature flag。
- **[反方挑战者]**：我反驳扩张派——"智能排序"是自嗨。真正的问题是：用户会不会懒得设 priority？第三种选择：先默认全部 "med"，只对 10% 用户开放。
- **[普通人]**：听起来就是给待办事项加个"急/不急"标签，我会用。但别一上来就给我很多选项，三个就够了。

### 3. 最终定案与执行动线
- **[决策整合者·战略裁决]**：
  - 裁决：有条件做——本周上线，但用 feature flag 先开给 10% 用户。
  - 主攻：默认 med + 三档选择 ／ 放弃：智能排序（下季度再议）
  - 采纳：反方挑战者的 10% 灰度 + 风险审查员的止损线；否决：扩张派的智能排序。
- **[执行者·第一步动作]**：
  1. 加 feature flag priority_levels，默认 10%
  2. 写 migration：旧数据补 priority = med
  3. 在 dashboard 加错误率 + 使用率两个指标

本推演仅供决策参考，不构成投资或法律建议。`;

const CSID = 'demo-council';
export const COUNCIL_RUN: Step[] = [
  { t: 0, ev: { hook_event_name: 'SessionStart', session_id: CSID, source: 'startup' } },
  { t: 1, ev: { hook_event_name: 'UserPromptSubmit', session_id: CSID, prompt: `/anthropic-skills:council ${COUNCIL_TOPIC}` } },
  { t: 3, ev: { hook_event_name: 'PreToolUse', session_id: CSID, tool_name: 'WebSearch', tool_input: { query: 'todo app priority feature adoption 2026' } } },
  { t: 7, ev: { hook_event_name: 'PostToolUse', session_id: CSID, tool_name: 'WebSearch', tool_input: { query: 'todo app priority feature adoption 2026' }, tool_response: { success: true } } },
  { t: 8, ev: { hook_event_name: 'PreToolUse', session_id: CSID, tool_name: 'Read', tool_input: { file_path: 'docs/metrics/retention.md' } } },
  { t: 10, ev: { hook_event_name: 'PostToolUse', session_id: CSID, tool_name: 'Read', tool_input: { file_path: 'docs/metrics/retention.md' }, tool_response: { success: true } } },
  { t: 14, ev: { hook_event_name: 'Stop', session_id: CSID, last_assistant_message: COUNCIL_MARKDOWN } },
];

export const SCENARIO_LENGTH = { feature: 96, council: 110 } as const;
