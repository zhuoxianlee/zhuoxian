import type { ReactNode } from 'react';
import { useOffice } from '../../store/useOffice';
import { SCREENS, WING_SCREENS } from '../../world/layout';
import { wrapText } from '../../textures/screens';
import { COUNCIL_BY_ID } from '../../sim/roster';
import { CanvasScreen } from './CanvasScreen';
import { Box } from './Primitives';

function Mount({ k, children }: { k: keyof typeof SCREENS; children: ReactNode }) {
  const s = SCREENS[k];
  return (
    <group position={[s.x, s.y, s.z]} rotation={[0, s.rot, 0]}>
      {children}
    </group>
  );
}

export function StrategyScreen() {
  const prompt = useOffice((s) => s.prompt);
  const active = useOffice((s) => Object.values(s.agents).filter((a) => a.active && a.id !== 'lead').length);
  const done = useOffice((s) => s.plan.filter((p) => p.status === 'completed').length);
  const total = useOffice((s) => s.plan.length);
  const s = SCREENS.strategy;
  return (
    <Mount k="strategy">
      <CanvasScreen w={s.w} h={s.h} px={512} deps={[prompt, active, done, total]} glow={0.95}
        paint={(ctx, w, h) => {
          ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = '#a855f7'; ctx.fillRect(0, 0, w, 34);
          ctx.fillStyle = '#fff'; ctx.font = 'bold 20px sans-serif'; ctx.fillText('STRATEGY · ORCHESTRATOR', 14, 24);
          ctx.fillStyle = '#94a3b8'; ctx.font = '15px sans-serif'; ctx.fillText('CURRENT MISSION', 14, 64);
          ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 22px sans-serif';
          wrapText(ctx, prompt ?? 'Waiting for the next prompt…', 14, 94, w - 28, 28, 3);
          ctx.fillStyle = '#94a3b8'; ctx.font = '16px sans-serif';
          ctx.fillText(`Active sub-agents: ${active}`, 14, h - 46);
          ctx.fillText(`Plan: ${done}/${total} done`, 260, h - 46);
          ctx.fillStyle = '#1e293b'; ctx.fillRect(14, h - 28, w - 28, 10);
          ctx.fillStyle = '#a855f7'; ctx.fillRect(14, h - 28, ((w - 28) * done) / Math.max(1, total), 10);
        }} />
    </Mount>
  );
}

export function KanbanBoard() {
  const plan = useOffice((s) => s.plan);
  const s = SCREENS.kanban;
  return (
    <Mount k="kanban">
      <Box p={[0, -s.h / 2 - 0.1, 0.03]} s={[s.w, 0.04, 0.08]} c="#9ca3af" />
      <CanvasScreen w={s.w} h={s.h} px={640} deps={[plan]} glow={0.75} bezel="#d1d5db"
        paint={(ctx, w, h) => {
          ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, w, h);
          const cols: [string, string[]][] = [['TO DO', ['pending']], ['DOING', ['in_progress']], ['DONE', ['completed']]];
          const cw = w / 3;
          cols.forEach(([title, st], c) => {
            ctx.fillStyle = '#334155'; ctx.font = 'bold 22px sans-serif'; ctx.fillText(title, c * cw + 16, 32);
            ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2;
            if (c) { ctx.beginPath(); ctx.moveTo(c * cw, 10); ctx.lineTo(c * cw, h - 10); ctx.stroke(); }
            plan.filter((p) => st.includes(p.status)).slice(0, 4).forEach((p, i) => {
              const x = c * cw + 14; const y = 48 + i * 58;
              ctx.fillStyle = ['#fde68a', '#bfdbfe', '#bbf7d0'][c]; ctx.fillRect(x, y, cw - 28, 50);
              ctx.fillStyle = '#1f2937'; ctx.font = '15px sans-serif';
              wrapText(ctx, p.content, x + 8, y + 20, cw - 44, 18, 2);
            });
          });
        }} />
    </Mount>
  );
}

export function QaBoard() {
  const qa = useOffice((s) => s.qa);
  const s = SCREENS.qaBoard;
  return (
    <Mount k="qaBoard">
      <CanvasScreen w={s.w} h={s.h} px={640} deps={[qa]} animate={qa.status === 'running' || Date.now() - qa.updatedAt < 3000} fps={12} glow={1.1}
        paint={(ctx, w, h) => {
          const age = (Date.now() - qa.updatedAt) / 1000;
          const color = qa.status === 'passed' ? '#22c55e' : qa.status === 'failed' ? '#ef4444' : qa.status === 'running' ? '#f59e0b' : '#64748b';
          ctx.fillStyle = '#050a0f'; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = color; ctx.fillRect(0, 0, w, 38);
          ctx.fillStyle = '#0b0f14'; ctx.font = 'bold 22px sans-serif';
          ctx.fillText(`TEST STATUS · ${qa.status.toUpperCase()}`, 16, 27);
          const shown = qa.status === 'passed' || qa.status === 'failed' ? Math.round(qa.passed * Math.min(1, age / 1.5)) : qa.status === 'running' ? Math.floor((Date.now() / 90) % (qa.total || 60)) : 0;
          ctx.fillStyle = color; ctx.font = 'bold 96px monospace';
          ctx.fillText(`${shown}/${qa.total || 60}`, 24, 150);
          ctx.font = '22px sans-serif'; ctx.fillStyle = '#cbd5e1';
          ctx.fillText(qa.status === 'idle' ? 'no runs yet' : 'tests passed', 30, 186);
          ctx.fillStyle = '#94a3b8'; ctx.font = '17px monospace';
          ctx.fillText(qa.command ? `$ ${qa.command}`.slice(0, 46) : '$ npm test', 30, 218);
          const bw = w - 60;
          ctx.fillStyle = '#1e293b'; ctx.fillRect(30, h - 36, bw, 14);
          ctx.fillStyle = color; ctx.fillRect(30, h - 36, (bw * shown) / Math.max(1, qa.total || 60), 14);
          if (qa.failed) { ctx.fillStyle = '#ef4444'; ctx.font = 'bold 26px sans-serif'; ctx.fillText(`${qa.failed} failed`, w - 170, 150); }
        }} />
    </Mount>
  );
}

const PHASES = ['', '本质与基准', '多维推演与对抗', '最终定案与执行动线'];

export function PresentationScreen() {
  const council = useOffice((s) => s.council);
  const lastHandoff = useOffice((s) => s.feed.find((f) => f.kind === 'handoff')?.text);
  const s = SCREENS.presentation;
  const speaker = council.speaking ? COUNCIL_BY_ID[council.speaking] : undefined;
  const line = council.lines[council.lines.length - 1];
  return (
    <Mount k="presentation">
      <CanvasScreen w={s.w} h={s.h} px={640} deps={[council.phase, council.speaking, council.lines.length, council.verdict, council.active, lastHandoff]} glow={1}
        paint={(ctx, w, h) => {
          ctx.fillStyle = '#0a0f1c'; ctx.fillRect(0, 0, w, h);
          if (!council.active && !council.lines.length) {
            ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 30px sans-serif'; ctx.fillText('HANDOFF ROOM', 24, 50);
            ctx.fillStyle = '#cbd5e1'; ctx.font = '20px sans-serif';
            wrapText(ctx, lastHandoff ?? 'Planning & review handoffs appear here.', 24, 96, w - 48, 28, 4);
            return;
          }
          ctx.fillStyle = '#eab308'; ctx.font = 'bold 26px sans-serif'; ctx.fillText('🏛 CLAUDE 9-COUNCIL', 24, 40);
          ctx.fillStyle = '#e2e8f0'; ctx.font = '18px sans-serif';
          wrapText(ctx, council.topic, 24, 70, w - 48, 22, 1);
          [1, 2, 3].forEach((p, i) => {
            ctx.fillStyle = council.phase === p ? '#eab308' : council.phase > p ? '#475569' : '#1e293b';
            ctx.fillRect(24 + i * ((w - 48) / 3), 92, (w - 60) / 3, 30);
            ctx.fillStyle = council.phase === p ? '#0a0f1c' : '#cbd5e1'; ctx.font = 'bold 15px sans-serif';
            ctx.fillText(`${p}. ${PHASES[p]}`, 32 + i * ((w - 48) / 3), 113);
          });
          if (council.verdict && !speaker) {
            ctx.fillStyle = '#22c55e'; ctx.font = 'bold 22px sans-serif'; ctx.fillText('VERDICT', 24, 160);
            ctx.fillStyle = '#f8fafc'; ctx.font = '20px sans-serif'; wrapText(ctx, council.verdict, 24, 192, w - 48, 26, 4);
            return;
          }
          const who = speaker ?? (line ? COUNCIL_BY_ID[line.memberId] : undefined);
          if (who) {
            ctx.fillStyle = who.color; ctx.font = 'bold 22px sans-serif'; ctx.fillText(`${who.zh} · ${who.name}`, 24, 160);
            ctx.fillStyle = '#f8fafc'; ctx.font = '19px sans-serif';
            wrapText(ctx, council.lines.filter((l) => l.memberId === who.id).slice(-1)[0]?.text ?? '…', 24, 192, w - 48, 25, 5);
          } else {
            ctx.fillStyle = '#94a3b8'; ctx.font = '20px sans-serif'; ctx.fillText('Members are taking their seats…', 24, 170);
          }
        }} />
    </Mount>
  );
}

function ago(iso?: string) {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '—';
  const d = Date.now() - t;
  const fut = d < 0;
  const m = Math.round(Math.abs(d) / 60000);
  const txt = m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
  return fut ? `in ${txt}` : `${txt} ago`;
}

function WingScreen({ k }: { k: number }) {
  const r = useOffice((s) => s.routines.find((x) => x.k === k));
  const state = useOffice((s) => (r ? s.agents[r.agentId]?.state : undefined));
  const scr = WING_SCREENS[k];
  if (!r) return null;
  const status = r.firedAt && Date.now() - r.firedAt < 10 * 60_000 ? 'RUNNING' : !r.enabled ? 'PAUSED' : (r.lastRun?.status ?? '').replace(/^ROUTINE_RUN_STATUS_/, '') || 'READY';
  const color = status === 'RUNNING' ? '#f59e0b' : status === 'SUCCEEDED' || status === 'READY' ? '#22c55e' : status === 'PAUSED' ? '#64748b' : '#ef4444';
  return (
    <group position={[scr.x, scr.y, scr.z]} rotation={[0, scr.rot, 0]}>
      <CanvasScreen w={scr.w} h={scr.h} px={512} deps={[r, state, status]} glow={r.enabled ? 1 : 0.55}
        paint={(ctx, w, h) => {
          ctx.fillStyle = '#0b1020'; ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = r.color; ctx.fillRect(0, 0, w, 10);
          ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 34px sans-serif';
          wrapText(ctx, r.name, 18, 54, w - 36, 36, 2);
          ctx.fillStyle = '#94a3b8'; ctx.font = '22px sans-serif';
          ctx.fillText(`${r.zh} · ${r.schedule}`.slice(0, 40), 18, h - 92);
          ctx.fillStyle = color; ctx.fillRect(18, h - 66, 150, 34);
          ctx.fillStyle = '#0b1020'; ctx.font = 'bold 20px sans-serif'; ctx.fillText(status.slice(0, 12), 26, h - 42);
          ctx.fillStyle = '#cbd5e1'; ctx.font = '19px sans-serif';
          ctx.fillText(r.live ? `last ${ago(r.lastRun?.firedAt)} · next ${ago(r.nextRunAt)}` : 'connect to load your schedule', 180, h - 42);
          if (state === 'Typing') { ctx.fillStyle = '#4ade80'; ctx.fillText('● working', w - 120, 30); }
        }} />
    </group>
  );
}

export function WingScreens() {
  return (
    <>
      {WING_SCREENS.map((s) => <WingScreen key={s.k} k={s.k} />)}
    </>
  );
}
