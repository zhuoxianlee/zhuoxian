import type { Look, RoleKey } from '../types';

export const ROLE_COLORS: Record<RoleKey, string> = {
  lead: '#a855f7',
  backend: '#22c55e',
  frontend: '#3b82f6',
  qa: '#f97316',
  research: '#14b8a6',
  council: '#eab308',
  routine: '#0ea5e9',
  generic: '#94a3b8',
};

export const ROLE_LABEL: Record<RoleKey, string> = {
  lead: 'LEAD',
  backend: 'BACKEND',
  frontend: 'FRONTEND',
  qa: 'QA',
  research: 'RESEARCH',
  council: 'COUNCIL',
  routine: 'ROUTINE',
  generic: 'SUB-AGENT',
};

export interface RosterEntry {
  id: string;
  name: string;
  title: string;
  role: RoleKey;
  look: Look;
  home: string; // initial spot
  station?: string;
}

/** 9-Council members (from the anthropic-skills:council skill), seated around the meeting table. */
export interface CouncilMember extends RosterEntry {
  zh: string;
  phase: 1 | 2 | 3;
  seat: string;
  color: string;
  /** short id used in team plans ("facts", "risk", …) */
  short: string;
  /** what this employee is good at when the Integrator hands out work */
  specialty: string;
  /** which Claude Code sub-agent kind maps onto this employee in live mode */
  maps?: RoleKey;
}

const DESKS: Record<string, string> = {
  first: 'st-backend-n1', facts: 'st-qa-a', expand: 'st-backend-n2', opportunity: 'st-backend-s2',
  risk: 'st-frontend-s1', devil: 'st-frontend-n1', everyday: 'st-frontend-n2', executor: 'st-frontend-s2', integrator: 'st-lead',
};
const SPECIALTY: Record<string, [string, RoleKey?]> = {
  first: ['strips a problem to its essence; definitions and first principles'],
  facts: ['facts, sources, definitions, reading uploaded documents', 'research'],
  expand: ['upside ideas, scaling, opportunities'],
  opportunity: ['numbers, returns, calculations, data and models, opportunity cost', 'backend'],
  risk: ['risks, worst cases, stop-loss lines, checking and fact-checking three times', 'qa'],
  devil: ['counter-arguments, blind spots, the overlooked third option'],
  everyday: ['plain-language explanations and common-sense checks'],
  executor: ['concrete action steps, write-ups and final deliverables', 'frontend'],
  integrator: ['plans, splits work, weighs evidence, gives the final answer', 'lead'],
};

const cm = (
  id: string, zh: string, name: string, phase: 1 | 2 | 3, seat: string, color: string, look: Look,
): CouncilMember => {
  const desk = DESKS[id];
  const [specialty, maps] = SPECIALTY[id];
  return {
    // the Decision Integrator is the office's Lead (agent id "lead")
    id: id === 'integrator' ? 'lead' : `council-${id}`,
    short: id, zh, name, title: zh, role: id === 'integrator' ? 'lead' : 'council', phase, seat, color, look,
    home: desk, station: desk, specialty, maps,
  };
};

export const COUNCIL: CouncilMember[] = [
  cm('first', '第一性思考者', 'First-Principles', 1, 'conf-n1', '#f43f5e',
    { skin: '#e9c2a0', hair: '#111', hairStyle: 'bald', outfit: 'sweater', top: '#3f3f46', accent: '#f43f5e', bottom: '#18181b', shoes: '#111', glasses: true, beard: true }),
  cm('facts', '事实研究员', 'Fact Researcher', 1, 'conf-n2', '#06b6d4',
    { skin: '#c99872', hair: '#1c1917', hairStyle: 'short', outfit: 'rolled', top: '#e0f2fe', accent: '#0369a1', bottom: '#1e3a8a', shoes: '#0f172a', glasses: true }),
  cm('expand', '扩张派', 'Expansionist', 2, 'conf-n3', '#84cc16',
    { skin: '#a46a45', hair: '#f59e0b', hairStyle: 'spiky', outfit: 'hoodie', top: '#65a30d', accent: '#ecfccb', bottom: '#27272a', shoes: '#fafafa' }),
  cm('opportunity', '机会分析师', 'Opportunity Analyst', 2, 'conf-s1', '#10b981',
    { skin: '#f1cfb0', hair: '#7c2d12', hairStyle: 'long', outfit: 'blazer', top: '#065f46', accent: '#d1fae5', bottom: '#1f2937', shoes: '#111827' }),
  cm('risk', '风险审查员', 'Risk Auditor', 2, 'conf-s2', '#ef4444',
    { skin: '#7a4a2e', hair: '#0a0a0a', hairStyle: 'short', outfit: 'blazer', top: '#450a0a', accent: '#fecaca', bottom: '#111827', shoes: '#000', glasses: true }),
  cm('devil', '反方挑战者', "Devil's Advocate", 2, 'conf-s3', '#8b5cf6',
    { skin: '#dcb08c', hair: '#312e81', hairStyle: 'spiky', outfit: 'vest', top: '#4c1d95', accent: '#ede9fe', bottom: '#0f172a', shoes: '#1e1b4b', beard: true }),
  cm('everyday', '普通人', 'Everyday Person', 2, 'conf-stand-1', '#f59e0b',
    { skin: '#e3ae86', hair: '#78350f', hairStyle: 'curly', outfit: 'hoodie', top: '#b45309', accent: '#fef3c7', bottom: '#3f6212', shoes: '#92400e' }),
  cm('integrator', '决策整合者', 'Decision Integrator', 3, 'presenter', '#eab308',
    { skin: '#b97a52', hair: '#d4d4d8', hairStyle: 'bun', outfit: 'blazer', top: '#1c1917', accent: '#eab308', bottom: '#1c1917', shoes: '#0c0a09', glasses: true }),
  cm('executor', '执行者', 'Executor', 3, 'conf-stand-2', '#0ea5e9',
    { skin: '#f5d0b5', hair: '#0c4a6e', hairStyle: 'buzz', outfit: 'rolled', top: '#f8fafc', accent: '#0284c7', bottom: '#075985', shoes: '#0f172a', headphones: true }),
];
export const COUNCIL_BY_ID: Record<string, CouncilMember> = Object.fromEntries(COUNCIL.map((c) => [c.id, c]));
export const COUNCIL_BY_SHORT: Record<string, CouncilMember> = Object.fromEntries(COUNCIL.map((c) => [c.short, c]));

/** The office staff: your 9-Council employees, each at their own desk (the Integrator leads). */
export const TEAM: RosterEntry[] = COUNCIL;

// ── Routine agents: one per scheduled task, each in its own Routine Wing office ──
export interface RoutineDef {
  /** agent id, also the plan id */
  id: string;
  name: string;
  zh: string;
  color: string;
  /** generic job description used when the live schedule cannot be read */
  job: string;
  /** schedule label used when the live schedule cannot be read */
  schedule: string;
  /** keywords that match one of your live scheduled tasks to this office */
  match: RegExp;
}

/** Default offices (generic descriptions; replaced by your live scheduled tasks when the connector is allowed). */
export const ROUTINE_DEFAULTS: RoutineDef[] = [
  { id: 'routine-morning', name: 'Morning Brief', zh: '早报', color: '#f59e0b', schedule: 'Weekday mornings', match: /morning|早报|brief/i,
    job: 'Prepares a short morning brief for a university student: the day ahead, key market moves and what deserves attention first.' },
  { id: 'routine-advice', name: 'Investment Advisor', zh: '投资顾问', color: '#10b981', schedule: 'On request', match: /invest|advice|顾问|建议|决策/i,
    job: 'Gives balanced, long-term investment analysis: business quality, valuation, risks and a hold / buy / avoid view. Never gives orders; always adds "not investment advice".' },
  { id: 'routine-pick', name: 'Daily Stock Pick', zh: '每日选股', color: '#6366f1', schedule: 'Daily', match: /select|pick|share|选股/i,
    job: 'Screens for one high-quality, reasonably valued company worth deeper research, or says "No buy today".' },
  { id: 'routine-alert', name: 'Price Alert', zh: '跌价提醒', color: '#ef4444', schedule: 'Weekday evenings', match: /alert|跌价|提醒|price/i,
    job: 'Checks holdings against alert lines (big drops, new lows) and explains whether a move is market noise or a fundamental problem.' },
  { id: 'routine-news', name: 'Portfolio News', zh: '持仓新闻', color: '#0ea5e9', schedule: 'Daily', match: /news|新闻|持仓/i,
    job: 'Scans news about the holdings and macro picture and keeps only items that change the investment thesis.' },
  { id: 'routine-study', name: 'Study Coach', zh: '学习教练', color: '#a855f7', schedule: 'Daily', match: /revision|final|exam|study|learn|复习/i,
    job: 'Plans revision for finals: likely topics, a daily study reminder and short practice questions.' },
];

export function routineEntry(def: RoutineDef, k: number): RosterEntry & { color: string } {
  let h = 0;
  for (const ch of def.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const look = lookFor(def.id, 'routine');
  return { id: def.id, name: def.name, title: `${def.zh} · Routine`, role: 'routine', look: { ...look, top: def.color, accent: '#f8fafc', headphones: (h & 2) === 2 }, home: `st-wing-${k}`, station: `st-wing-${k}`, color: def.color };
}

/** Map a council heading such as "决策整合者·战略裁决" to a member id. */
export function councilMemberFromHeading(h: string): CouncilMember | undefined {
  const t = h.replace(/\s/g, '');
  return COUNCIL.find((c) => t.startsWith(c.zh) || t.toLowerCase().startsWith(c.name.toLowerCase()));
}

const SKINS = ['#f1c9a5', '#d9a47a', '#a8714c', '#7b4b2c', '#e7b98f'];
const HAIRS = ['#1b1b1b', '#5b3a1e', '#a16207', '#7f1d1d', '#e5e7eb'];
const STYLES = ['short', 'spiky', 'long', 'curly', 'buzz', 'bob'] as const;
const OUTFITS = ['hoodie', 'rolled', 'sweater', 'vest', 'blazer'] as const;
const TOPS = ['#475569', '#be123c', '#0e7490', '#4d7c0f', '#7e22ce', '#c2410c'];

export function guessRole(s: string | undefined): RoleKey {
  const t = (s ?? '').toLowerCase();
  if (t.startsWith('council')) return 'council';
  if (t.startsWith('routine')) return 'routine';
  if (/(back|api|server|db|database|infra)/.test(t)) return 'backend';
  if (/(front|ui|react|web|css|design)/.test(t)) return 'frontend';
  if (/(qa|test|review|verif)/.test(t)) return 'qa';
  if (/(research|explore|search|docs|analy)/.test(t)) return 'research';
  return 'generic';
}

/** Deterministic random look for dynamically spawned sub-agents. */
export function lookFor(id: string, role: RoleKey): Look {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const p = <T,>(a: readonly T[], k: number) => a[(h >>> k) % a.length];
  return {
    skin: p(SKINS, 1), hair: p(HAIRS, 3), hairStyle: p(STYLES, 5), outfit: p(OUTFITS, 7),
    top: p(TOPS, 9), accent: ROLE_COLORS[role], bottom: '#334155', shoes: '#1f2937',
    glasses: (h & 4) === 4, headphones: (h & 8) === 8,
  };
}
