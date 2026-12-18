import { create } from 'zustand';
import type { Agent, AnimState, Approval, CouncilLine, FeedItem, Goal, MoveMode, RoomId } from '../types';
import { SPOTS } from '../world/layout';
import { COUNCIL, ROLE_COLORS, ROUTINE_DEFAULTS, TEAM, routineEntry, type RosterEntry } from '../sim/roster';

export type CameraMode = 'director' | 'walk';
export type Connection = 'connecting' | 'live' | 'demo';
export type DemoKind = 'feature' | 'council' | 'mission' | null;

/** One routine office: a scheduled task shown as an agent with its own workplace. */
export interface RoutineInfo {
  k: number;
  agentId: string;
  name: string;
  zh: string;
  color: string;
  job: string;
  schedule: string;
  enabled: boolean;
  live: boolean;
  triggerId?: string;
  nextRunAt?: string;
  lastRun?: { status: string; firedAt?: string; finishedAt?: string };
  firedAt?: number;
}

export interface Attachment {
  id: string;
  name: string;
  kind: 'pdf' | 'docx' | 'pptx' | 'text';
  pages: number;
  chars: number;
  text: string;
}

export interface MissionAssignment { role: string; task: string; result: string; done: boolean }
export interface MissionState {
  status: 'idle' | 'thinking' | 'running' | 'done' | 'error';
  mode: 'team' | 'council';
  question: string;
  summary?: string;
  assignments: MissionAssignment[];
  final?: string;
  error?: string;
  offline?: boolean;
  startedAt?: number;
}

export interface QaBoard {
  status: 'idle' | 'running' | 'passed' | 'failed';
  passed: number;
  failed: number;
  total: number;
  command?: string;
  updatedAt: number;
}

export interface CouncilState {
  active: boolean;
  topic: string;
  phase: 0 | 1 | 2 | 3;
  lines: CouncilLine[];
  speaking?: string;
  verdict?: string;
  actions: string[];
}

export interface Focus { x: number; z: number; y?: number; dist?: number; seq: number }

interface OfficeState {
  epoch: number;
  agents: Record<string, Agent>;
  order: string[];
  occupancy: Record<string, string>;
  feed: FeedItem[];
  approvals: Approval[];
  qa: QaBoard;
  plan: { content: string; status: string }[];
  prompt?: string;
  council: CouncilState;
  connection: Connection;
  camera: CameraMode;
  pointerLocked: boolean;
  selectedId?: string;
  selectedRoom?: RoomId;
  focus?: Focus;
  demo: DemoKind;
  demoProgress: number;
  mission: MissionState;
  setMission: (m: Partial<MissionState>) => void;
  routines: RoutineInfo[];
  routineSource: 'default' | 'loading' | 'live' | 'unavailable';
  routineNote?: string;
  attachments: Attachment[];
  askTarget?: string;

  // actions
  reset: () => void;
  addAgent: (a: Agent) => void;
  removeAgent: (id: string) => void;
  patchAgent: (id: string, patch: Partial<Agent>) => void;
  setGoal: (id: string, spotId: string, arrive: AnimState, mode?: MoveMode) => boolean;
  setArrive: (id: string, arrive: AnimState) => void;
  reportState: (id: string, state: AnimState) => void;
  pushFeed: (item: Omit<FeedItem, 'id'>) => void;
  setQa: (qa: Partial<QaBoard>) => void;
  setCouncil: (c: Partial<CouncilState>) => void;
  addApproval: (a: Approval) => void;
  resolveApproval: (agentId: string) => void;
  setConnection: (c: Connection) => void;
  setCamera: (c: CameraMode) => void;
  setPointerLocked: (v: boolean) => void;
  select: (id?: string) => void;
  selectRoom: (room?: RoomId) => void;
  flyTo: (x: number, z: number, dist?: number, y?: number) => void;
  set: (p: Partial<OfficeState>) => void;
}

let feedSeq = 0;
let goalSeq = 1;

export function makeAgent(e: RosterEntry, extra: Partial<Agent> = {}): Agent {
  return {
    id: e.id,
    name: e.name,
    title: e.title,
    role: e.role,
    color: 'color' in e && typeof (e as { color?: string }).color === 'string' ? (e as { color: string }).color : ROLE_COLORS[e.role],
    look: e.look,
    stationId: e.station,
    goal: { spotId: e.home, arrive: e.home.startsWith('st-') ? 'SittingIdle' : e.home.startsWith('lounge') ? 'CoffeeBreak' : 'Idle', mode: 'walk', seq: goalSeq++ },
    state: 'Idle',
    active: false,
    calls: [],
    files: [],
    ...extra,
  };
}

export function defaultRoutines(): RoutineInfo[] {
  return ROUTINE_DEFAULTS.map((d, k) => ({ k, agentId: d.id, name: d.name, zh: d.zh, color: d.color, job: d.job, schedule: d.schedule, enabled: true, live: false }));
}
let currentRoutines: RoutineInfo[] = defaultRoutines();
export const setCurrentRoutines = (r: RoutineInfo[]) => {
  currentRoutines = r;
};

function initial() {
  const agents: Record<string, Agent> = {};
  const occupancy: Record<string, string> = {};
  const staff: (RosterEntry & { color?: string })[] = [
    ...TEAM,
    ...currentRoutines.map((r) => {
      const def = ROUTINE_DEFAULTS.find((d) => d.id === r.agentId) ?? ROUTINE_DEFAULTS[r.k];
      return { ...routineEntry({ ...def, name: r.name, color: r.color }, r.k), title: `${r.zh} · Routine` };
    }),
  ];
  for (const e of staff) {
    agents[e.id] = makeAgent(e);
    occupancy[e.home] = e.id;
  }
  return {
    agents,
    order: staff.map((t) => t.id),
    occupancy,
    feed: [] as FeedItem[],
    approvals: [] as Approval[],
    qa: { status: 'idle', passed: 0, failed: 0, total: 60, updatedAt: 0 } as QaBoard,
    plan: [
      { content: 'Hook server online', status: 'completed' },
      { content: 'Waiting for next prompt', status: 'pending' },
    ],
    prompt: undefined,
    council: { active: false, topic: '', phase: 0, lines: [], actions: [] } as CouncilState,
    selectedId: undefined,
    demoProgress: 0,
  };
}

export const useOffice = create<OfficeState>()((set, get) => ({
  epoch: 0,
  ...initial(),
  connection: 'connecting',
  camera: 'director',
  pointerLocked: false,
  demo: null,
  mission: { status: 'idle', mode: 'team', question: '', assignments: [] },
  routines: defaultRoutines(),
  routineSource: 'default',
  attachments: [],
  askTarget: undefined,
  setMission: (m) => set((s) => ({ mission: { ...s.mission, ...m } })),
  focus: undefined,
  selectedRoom: undefined,

  reset: () => set((s) => ({ ...initial(), epoch: s.epoch + 1, demo: null })),

  addAgent: (a) =>
    set((s) => ({
      agents: { ...s.agents, [a.id]: a },
      order: s.order.includes(a.id) ? s.order : [...s.order, a.id],
      occupancy: { ...s.occupancy, [a.goal.spotId]: a.id },
    })),

  removeAgent: (id) =>
    set((s) => {
      const agents = { ...s.agents };
      delete agents[id];
      const occupancy = Object.fromEntries(Object.entries(s.occupancy).filter(([, v]) => v !== id));
      return { agents, order: s.order.filter((o) => o !== id), occupancy, selectedId: s.selectedId === id ? undefined : s.selectedId };
    }),

  patchAgent: (id, patch) =>
    set((s) => (s.agents[id] ? { agents: { ...s.agents, [id]: { ...s.agents[id], ...patch } } } : {})),

  setGoal: (id, spotId, arrive, mode = 'walk') => {
    const s = get();
    const a = s.agents[id];
    if (!a || !SPOTS[spotId]) return false;
    const holder = s.occupancy[spotId];
    if (holder && holder !== id) return false;
    const occupancy = Object.fromEntries(Object.entries(s.occupancy).filter(([, v]) => v !== id));
    occupancy[spotId] = id;
    const goal: Goal = { spotId, arrive, mode, seq: goalSeq++ };
    set({ occupancy, agents: { ...s.agents, [id]: { ...a, goal, override: undefined } } });
    return true;
  },

  setArrive: (id, arrive) => {
    const a = get().agents[id];
    if (!a || a.goal.arrive === arrive) return;
    set((s) => ({ agents: { ...s.agents, [id]: { ...a, goal: { ...a.goal, arrive } } } }));
  },

  reportState: (id, state) => {
    const a = get().agents[id];
    if (a && a.state !== state) set((s) => ({ agents: { ...s.agents, [id]: { ...a, state } } }));
  },

  pushFeed: (item) => set((s) => ({ feed: [{ ...item, id: `f${feedSeq++}` }, ...s.feed].slice(0, 250) })),
  setQa: (qa) => set((s) => ({ qa: { ...s.qa, ...qa, updatedAt: Date.now() } })),
  setCouncil: (c) => set((s) => ({ council: { ...s.council, ...c } })),
  addApproval: (a) => set((s) => ({ approvals: [...s.approvals.filter((x) => x.agentId !== a.agentId), a] })),
  resolveApproval: (agentId) => set((s) => ({ approvals: s.approvals.filter((x) => x.agentId !== agentId) })),
  setConnection: (connection) => set({ connection }),
  setCamera: (camera) => set({ camera, pointerLocked: false }),
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),
  select: (selectedId) => set({ selectedId, selectedRoom: undefined }),
  selectRoom: (selectedRoom) => set({ selectedRoom }),
  flyTo: (x, z, dist, y) => set((s) => ({ focus: { x, z, dist, y, seq: (s.focus?.seq ?? 0) + 1 } })),
  set: (p) => set(p),
}));

export const councilIds = new Set(COUNCIL.map((c) => c.id));
