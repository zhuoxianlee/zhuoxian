export const ANIM_STATES = [
  'Idle', 'Walking', 'Running', 'SittingIdle', 'Typing', 'WhiteboardPlanning',
  'Talking', 'HandingOff', 'WaitingApproval', 'Celebrating', 'CoffeeBreak',
] as const;
export type AnimState = (typeof ANIM_STATES)[number];

export type RoleKey = 'lead' | 'backend' | 'frontend' | 'qa' | 'research' | 'council' | 'routine' | 'generic';
export type RoomId = 'lead' | 'bullpen' | 'qa' | 'hall' | 'conference' | 'atrium' | 'lounge' | 'wing';

export type HairStyle = 'short' | 'spiky' | 'bun' | 'long' | 'buzz' | 'curly' | 'bob' | 'bald';
export type Outfit = 'hoodie' | 'blazer' | 'rolled' | 'sweater' | 'vest';

export interface Look {
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  outfit: Outfit;
  top: string;
  accent: string; // shirt / tie / hood trim
  bottom: string;
  shoes: string;
  glasses?: boolean;
  beard?: boolean;
  headphones?: boolean;
}

export type MoveMode = 'walk' | 'run' | 'handoff';

export interface Goal {
  spotId: string;
  arrive: AnimState;
  mode: MoveMode;
  seq: number;
}

export interface ToolCall {
  id: string;
  ts: number;
  kind: string;
  tool?: string;
  detail?: string;
  status: 'running' | 'done' | 'waiting' | 'failed';
}

export interface Agent {
  id: string;
  name: string;
  title: string;
  role: RoleKey;
  color: string;
  look: Look;
  parentId?: string;
  councilSeat?: string;
  stationId?: string;
  goal: Goal;
  state: AnimState;
  override?: AnimState;
  active: boolean;
  task?: string;
  tool?: string;
  detail?: string;
  file?: string;
  command?: string;
  speech?: string;
  calls: ToolCall[];
  files: { path: string; mode: 'read' | 'edit' }[];
  spawn?: [number, number];
  leaving?: boolean;
}

export interface FeedItem {
  id: string;
  ts: number;
  agentId: string;
  kind: string;
  text: string;
}

export interface Approval {
  id: string;
  agentId: string;
  tool?: string;
  detail?: string;
  ts: number;
}

export interface CouncilLine {
  memberId: string;
  phase: 1 | 2 | 3;
  text: string;
}
