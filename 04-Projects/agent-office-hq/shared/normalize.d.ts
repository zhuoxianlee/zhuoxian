export type HookKind =
  | 'SessionStart' | 'UserPromptSubmit' | 'SubagentStart' | 'PreToolUse' | 'PostToolUse'
  | 'PermissionRequest' | 'SubagentStop' | 'Stop' | 'Notification' | 'SessionEnd'
  | 'Say' | 'Move' | 'CouncilPhase' | 'CouncilEnd' | 'Custom';

export interface TestResult { passed: number; failed: number; total: number }
export interface TodoItem { content: string; status: string }

export interface NormalizedEvent {
  id: string;
  ts: number;
  kind: HookKind;
  sessionId: string;
  agentId: string;
  agentType?: string;
  agentName?: string;
  parentId?: string;
  priority?: 'high' | 'normal' | string;
  tool?: string;
  detail?: string;
  file?: string;
  command?: string;
  text?: string;
  /** Full last_assistant_message on Stop / SubagentStop (≤ 20k chars). */
  fullText?: string;
  todos?: TodoItem[];
  target?: string;
  phase?: string;
  test?: TestResult;
  ok?: boolean;
  spawnType?: string;
  spawnDescription?: string;
}

export function normalizeEvent(raw: Record<string, unknown>): NormalizedEvent;
export function parseTestResult(text: string): TestResult | undefined;
