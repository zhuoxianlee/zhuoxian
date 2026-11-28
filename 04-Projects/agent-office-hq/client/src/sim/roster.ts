import type { Look, RoleKey } from '../types';

export const ROLE_COLORS: Record<RoleKey, string> = {
  lead: '#a855f7',
  backend: '#22c55e',
  frontend: '#3b82f6',
  qa: '#f97316',
  research: '#14b8a6',
  council: '#eab308',
  generic: '#94a3b8',
};

export const ROLE_LABEL: Record<RoleKey, string> = {
  lead: 'LEAD',
  backend: 'BACKEND',
  frontend: 'FRONTEND',
  qa: 'QA',
  research: 'RESEARCH',
  council: 'COUNCIL',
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

export const TEAM: RosterEntry[] = [
  {
    id: 'lead', name: 'Ava', title: 'Lead Architect', role: 'lead', home: 'st-lead', station: 'st-lead',
    look: { skin: '#e8b996', hair: '#1f1a17', hairStyle: 'bun', outfit: 'blazer', top: '#2b3a55', accent: '#f1f5f9', bottom: '#1e293b', shoes: '#111827', glasses: true },
  },
  {
    id: 'backend', name: 'Marcus', title: 'Backend Agent', role: 'backend', home: 'lounge-couch-a0', station: 'st-backend-s1',
    look: { skin: '#8d5a3b', hair: '#2a1a10', hairStyle: 'buzz', outfit: 'hoodie', top: '#2f4f3a', accent: '#22c55e', bottom: '#374151', shoes: '#f3f4f6', beard: true, headphones: true },
  },
  {
    id: 'frontend', name: 'Priya', title: 'Frontend Agent', role: 'frontend', home: 'lounge-espresso', station: 'st-frontend-s1',
    look: { skin: '#c68e63', hair: '#140d0a', hairStyle: 'long', outfit: 'rolled', top: '#dbeafe', accent: '#1d4ed8', bottom: '#334155', shoes: '#7c2d12' },
  },
  {
    id: 'qa', name: 'Diego', title: 'QA Agent', role: 'qa', home: 'lounge-stand-1', station: 'st-qa-a',
    look: { skin: '#d9a47a', hair: '#4a2c17', hairStyle: 'curly', outfit: 'vest', top: '#f97316', accent: '#fff7ed', bottom: '#1f2937', shoes: '#0f172a' },
  },
  {
    id: 'research', name: 'Mei', title: 'Researcher', role: 'research', home: 'lounge-couch-c0', station: 'st-backend-n1',
    look: { skin: '#f0c8a8', hair: '#3b2a20', hairStyle: 'bob', outfit: 'sweater', top: '#0f766e', accent: '#ccfbf1', bottom: '#44403c', shoes: '#292524', glasses: true },
  },
];

/** 9-Council members (from the anthropic-skills:council skill), seated around the meeting table. */
export interface CouncilMember extends RosterEntry {
  zh: string;
  phase: 1 | 2 | 3;
  seat: string;
  color: string;
}

const cm = (
  id: string, zh: string, name: string, phase: 1 | 2 | 3, seat: string, color: string, look: Look,
): CouncilMember => ({ id: `council-${id}`, zh, name, title: zh, role: 'council', phase, seat, color, look, home: seat });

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
export const COUNCIL_BY_ID = Object.fromEntries(COUNCIL.map((c) => [c.id, c]));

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
