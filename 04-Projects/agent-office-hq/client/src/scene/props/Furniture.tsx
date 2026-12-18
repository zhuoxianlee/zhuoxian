import { useOffice } from '../../store/useOffice';
import { paintMonitor, type ScreenMode } from '../../textures/screens';
import { ALU, DARK, DESK_TOP, WOOD } from '../materials';
import { CanvasScreen } from './CanvasScreen';
import { Box, Cyl, Ico } from './Primitives';

/** What a station's monitors should show — returned as a string so zustand only re-renders on change. */
function useStationScreen(stationId?: string) {
  return useOffice((s) => {
    if (!stationId) return 'idle||#64748b';
    const a = Object.values(s.agents).find((x) => x.stationId === stationId && x.goal.spotId === stationId);
    if (!a) return 'idle||#64748b';
    let mode: ScreenMode = 'idle';
    if (a.state === 'Typing') mode = a.tool === 'Bash' ? 'terminal' : /^(Read|Grep|Glob|WebFetch|WebSearch)$/.test(a.tool ?? '') ? 'read' : 'code';
    else if (a.state === 'SittingIdle' || a.state === 'Talking' || a.state === 'WaitingApproval') mode = 'read';
    const label = a.tool === 'Bash' ? `Bash ${a.command ?? ''}` : a.file ?? a.detail ?? `${a.name} — workspace`;
    return `${mode}|${label}|${a.color}`;
  });
}

function Monitor({ sig, side, w = 0.56, h = 0.34 }: { sig: string; side: 0 | 1; w?: number; h?: number }) {
  const [mode0, label, accent] = sig.split('|') as [ScreenMode, string, string];
  // left screen = editor, right screen = terminal while running Bash, else a slow-scrolling reference
  const mode: ScreenMode = side === 1 ? (mode0 === 'terminal' ? 'terminal' : mode0 === 'idle' ? 'idle' : 'read') : mode0 === 'terminal' ? 'read' : mode0;
  const active = mode !== 'idle';
  return (
    <CanvasScreen
      w={w}
      h={h}
      px={256}
      deps={[mode, label, accent]}
      animate={active}
      fps={mode === 'code' || mode === 'terminal' ? 10 : 3}
      glow={active ? (mode0 === 'read' ? 0.8 : 1.15) : 0.35}
      paint={(ctx, cw, ch, t) => paintMonitor(ctx, cw, ch, t, mode, side === 1 && mode === 'terminal' ? label : label, accent)}
    />
  );
}

function MonitorStand({ x, z, ry, sig, side, w, h }: { x: number; z: number; ry: number; sig: string; side: 0 | 1; w?: number; h?: number }) {
  return (
    <group position={[x, 0.74, z]} rotation={[0, ry, 0]}>
      <Box p={[0, 0, -0.04]} s={[0.22, 0.015, 0.16]} c={DARK} />
      <Box p={[0, 0, -0.06]} s={[0.04, 0.12, 0.03]} c={DARK} />
      <group position={[0, 0.3, 0]}>
        <Monitor sig={sig} side={side} w={w} h={h} />
      </group>
    </group>
  );
}

export function PodDesk({ w, d, wing, stationId, flip }: { w: number; d: number; wing?: -1 | 1; stationId?: string; flip: boolean }) {
  const sig = useStationScreen(stationId);
  const lw = (wing ?? 1) * (flip ? -1 : 1);
  return (
    <group>
      <Box p={[0, 0.7, 0]} s={[w, 0.04, d]} c={DESK_TOP} />
      <Box p={[-w / 2 + 0.03, 0, 0]} s={[0.04, 0.7, d - 0.08]} c={ALU} metal={0.5} />
      <Box p={[w / 2 - 0.03, 0, 0]} s={[0.04, 0.7, d - 0.08]} c={ALU} metal={0.5} />
      <Box p={[0, 0.22, -d / 2 + 0.06]} s={[w - 0.1, 0.42, 0.03]} c="#9aa6b2" />
      <Box p={[0, 0.74, -d / 2 + 0.015]} s={[w, 0.32, 0.03]} c="#8aa0b6" />
      {wing && (
        <>
          <Box p={[lw * (w / 2 - 0.25), 0.7, d / 2 + 0.25]} s={[0.5, 0.04, 0.5]} c={DESK_TOP} />
          <Box p={[lw * (w / 2 - 0.03), 0, d / 2 + 0.25]} s={[0.04, 0.7, 0.44]} c={ALU} metal={0.5} />
        </>
      )}
      <MonitorStand x={-0.32} z={-d / 2 + 0.24} ry={0.14} sig={sig} side={0} />
      <MonitorStand x={0.32} z={-d / 2 + 0.24} ry={-0.14} sig={sig} side={1} />
      <Box p={[0, 0.72, 0.12]} s={[0.44, 0.02, 0.14]} c="#1f2937" />
      <Box p={[0.33, 0.72, 0.14]} s={[0.06, 0.02, 0.09]} c="#1f2937" />
      <Box p={[-lw * (w / 2 - 0.24), 0, -0.08]} s={[0.2, 0.44, 0.42]} c="#1c1f26" />
      <Box p={[-lw * (w / 2 - 0.24), 0.36, 0.135]} s={[0.12, 0.02, 0.005]} c="#38bdf8" shadow={false} />
      <Cyl p={[lw * (w / 2 - 0.16), 0.72, -d / 2 + 0.16]} rt={0.06} rb={0.045} h={0.1} c="#e5e7eb" />
      <Ico p={[lw * (w / 2 - 0.16), 0.9, -d / 2 + 0.16]} rad={0.1} c="#4d9a4b" />
      <Cyl p={[-0.62, 0.72, 0.2]} rt={0.035} rb={0.035} h={0.09} c="#f8fafc" seg={6} />
    </group>
  );
}

export function ExecDesk({ stationId }: { stationId: string }) {
  const sig = useStationScreen(stationId);
  return (
    <group>
      <Box p={[0, 0.7, 0]} s={[2.2, 0.06, 0.9]} c={WOOD} />
      <Box p={[-1.05, 0, 0]} s={[0.1, 0.7, 0.86]} c="#8a5a35" />
      <Box p={[1.05, 0, 0]} s={[0.1, 0.7, 0.86]} c="#8a5a35" />
      <Box p={[0, 0.15, -0.38]} s={[2.0, 0.55, 0.05]} c="#8a5a35" />
      <MonitorStand x={0} z={-0.22} ry={0} sig={sig} side={0} w={0.9} h={0.45} />
      <Box p={[0, 0.76, 0.12]} s={[0.44, 0.02, 0.14]} c="#1f2937" />
      <Box p={[0.75, 0.76, 0.05]} s={[0.34, 0.02, 0.24]} c="#cbd5e1" />
      <Cyl p={[-0.85, 0.76, -0.2]} rt={0.07} rb={0.05} h={0.1} c="#f8fafc" />
      <Ico p={[-0.85, 0.96, -0.2]} rad={0.12} c="#3f8f4f" />
      <Box p={[-0.5, 0.76, 0.2]} s={[0.22, 0.03, 0.3]} c="#f1f5f9" />
    </group>
  );
}

export function QaDesk({ stationId }: { stationId: string }) {
  const sig = useStationScreen(stationId);
  return (
    <group>
      <Box p={[0, 0.7, 0]} s={[2, 0.04, 1]} c="#dfe7ea" />
      {[-0.95, 0.95].map((x) => <Box key={x} p={[x, 0, 0]} s={[0.05, 0.7, 0.92]} c={ALU} metal={0.5} />)}
      <Box p={[0, 0.72, -0.4]} s={[1.9, 0.38, 0.06]} c="#cbd5e1" />
      <MonitorStand x={-0.3} z={-0.22} ry={0.1} sig={sig} side={0} />
      <MonitorStand x={0.32} z={-0.22} ry={-0.1} sig={sig} side={1} />
      {/* device test rig */}
      {[-0.82, -0.7, 0.72].map((x, i) => (
        <group key={x}>
          <Box p={[x, 0.72, 0.05]} s={[i === 2 ? 0.2 : 0.07, i === 2 ? 0.15 : 0.13, 0.015]} c="#111827" r={[-0.3, 0, 0]} />
        </group>
      ))}
      <Box p={[0, 0.72, 0.15]} s={[0.44, 0.02, 0.14]} c="#1f2937" />
    </group>
  );
}

export function OfficeChair({ color = '#334155' }: { color?: string }) {
  return (
    <group>
      {[0, 1, 2, 3, 4].map((k) => (
        <group key={k} rotation={[0, (k * Math.PI * 2) / 5, 0]}>
          <Box p={[0, 0.03, 0.14]} s={[0.05, 0.04, 0.28]} c={DARK} />
          <Box p={[0, 0, 0.27]} s={[0.05, 0.04, 0.05]} c="#111" />
        </group>
      ))}
      <Cyl p={[0, 0.05, 0]} rt={0.025} rb={0.03} h={0.33} c={ALU} metal={0.6} seg={6} />
      <Box p={[0, 0.38, 0.02]} s={[0.48, 0.07, 0.46]} c={color} />
      <Box p={[0, 0.48, -0.23]} s={[0.44, 0.58, 0.06]} c={color} r={[-0.08, 0, 0]} />
      <Box p={[0, 0.43, -0.2]} s={[0.06, 0.12, 0.05]} c={DARK} />
      {[-0.26, 0.26].map((x) => (
        <group key={x}>
          <Box p={[x, 0.42, -0.02]} s={[0.04, 0.18, 0.04]} c={DARK} />
          <Box p={[x, 0.6, 0.02]} s={[0.07, 0.03, 0.26]} c={DARK} />
        </group>
      ))}
    </group>
  );
}

export function MeetingChair({ color = '#e2e8f0' }: { color?: string }) {
  return (
    <group>
      {[-0.2, 0.2].map((x) => <Box key={x} p={[x, 0, 0]} s={[0.03, 0.4, 0.42]} c={ALU} metal={0.6} />)}
      <Box p={[0, 0.4, 0.02]} s={[0.46, 0.06, 0.44]} c={color} />
      <Box p={[0, 0.46, -0.22]} s={[0.44, 0.48, 0.05]} c={color} r={[-0.12, 0, 0]} />
    </group>
  );
}

export function MeetingTable() {
  return (
    <group>
      <Box p={[0, 0.7, 0]} s={[5, 0.06, 1.8]} c="#6b4a33" />
      {[-1.6, 1.6].map((x) => (
        <group key={x}>
          <Box p={[x, 0, 0]} s={[0.5, 0.04, 1.0]} c={DARK} />
          <Box p={[x, 0.04, 0]} s={[0.14, 0.66, 0.6]} c={DARK} />
        </group>
      ))}
      <Cyl p={[0, 0.76, 0]} rt={0.12} rb={0.14} h={0.04} c="#111827" seg={6} />
      {[-1.9, -0.1, 1.7].map((x, i) => (
        <Box key={x} p={[x, 0.76, i % 2 ? 0.45 : -0.45]} s={[0.32, 0.015, 0.22]} c="#cbd5e1" />
      ))}
      <Box p={[0.9, 0.76, 0.3]} s={[0.22, 0.01, 0.3]} c="#fef3c7" />
    </group>
  );
}

export function Couch({ len = 2.4, color = '#5b6b8c' }: { len?: number; color?: string }) {
  const d = 0.9;
  return (
    <group>
      <Box p={[0, 0.06, 0]} s={[len, 0.28, d]} c={color} />
      <Box p={[0, 0, 0]} s={[len - 0.1, 0.06, d - 0.1]} c={DARK} />
      {[-1, 1].map((k) => <Box key={k} p={[(k * (len - 0.42)) / 4, 0.34, 0.1]} s={[(len - 0.42) / 2 - 0.02, 0.1, d - 0.3]} c="#6e7fa3" />)}
      <Box p={[0, 0.34, -d / 2 + 0.13]} s={[len - 0.4, 0.46, 0.26]} c={color} r={[-0.1, 0, 0]} />
      {[-1, 1].map((k) => <Box key={k} p={[k * (len / 2 - 0.1), 0.06, 0]} s={[0.2, 0.5, d]} c={color} />)}
      <Box p={[len / 2 - 0.5, 0.44, -0.12]} s={[0.36, 0.3, 0.1]} c="#f59e0b" r={[-0.2, 0.2, 0]} />
    </group>
  );
}

export function CoffeeTable() {
  return (
    <group>
      <Box p={[0, 0.36, 0]} s={[1.4, 0.05, 0.7]} c={WOOD} />
      {[[-0.62, -0.28], [0.62, -0.28], [-0.62, 0.28], [0.62, 0.28]].map(([x, z]) => <Box key={`${x}${z}`} p={[x, 0, z]} s={[0.05, 0.36, 0.05]} c={DARK} />)}
      <Box p={[-0.3, 0.41, 0.05]} s={[0.3, 0.02, 0.22]} c="#ef4444" />
      <Cyl p={[0.35, 0.41, -0.1]} rt={0.04} rb={0.035} h={0.08} c="#f8fafc" seg={6} />
    </group>
  );
}

export function Counter() {
  return (
    <group>
      <Box p={[0, 0, 0]} s={[4, 0.86, 0.75]} c="#e5e7eb" />
      {[-1.5, -0.5, 0.5, 1.5].map((x) => <Box key={x} p={[x, 0.08, 0.376]} s={[0.94, 0.7, 0.01]} c="#d1d5db" shadow={false} />)}
      <Box p={[0, 0.86, 0]} s={[4.04, 0.05, 0.79]} c="#374151" />
      {/* espresso machine */}
      <group position={[-0.8, 0.91, -0.08]}>
        <Box p={[0, 0, 0]} s={[0.46, 0.42, 0.36]} c="#b91c1c" rough={0.4} />
        <Box p={[0, 0.42, 0]} s={[0.48, 0.05, 0.38]} c={ALU} metal={0.7} />
        <Box p={[0, 0.12, 0.19]} s={[0.36, 0.06, 0.06]} c={ALU} metal={0.7} />
        <Cyl p={[-0.08, 0.04, 0.22]} rt={0.03} rb={0.03} h={0.05} c="#f8fafc" seg={6} />
        <Box p={[0.14, 0.28, 0.181]} s={[0.08, 0.04, 0.005]} c="#22d3ee" shadow={false} />
      </group>
      {[0.1, 0.25, 0.4].map((x) => <Cyl key={x} p={[x, 0.91, 0.12]} rt={0.04} rb={0.035} h={0.09} c={['#f8fafc', '#fde68a', '#bfdbfe'][Math.round(x * 10) % 3]} seg={6} />)}
      <Cyl p={[1.2, 0.91, 0]} rt={0.16} rb={0.1} h={0.08} c="#e2e8f0" seg={8} />
      <Ico p={[1.18, 1.02, 0.02]} rad={0.06} c="#f97316" />
      <Ico p={[1.26, 1.01, -0.04]} rad={0.055} c="#84cc16" />
      <Box p={[1.7, 0.91, -0.1]} s={[0.4, 0.3, 0.32]} c="#f1f5f9" />
    </group>
  );
}

export function Cooler() {
  return (
    <group>
      <Box p={[0, 0, 0]} s={[0.36, 0.95, 0.36]} c="#f1f5f9" />
      <Box p={[0, 0.6, 0.181]} s={[0.12, 0.08, 0.005]} c="#60a5fa" shadow={false} />
      <Cyl p={[0, 0.95, 0]} rt={0.14} rb={0.15} h={0.42} c="#7dd3fc" seg={8} />
      <Cyl p={[0, 1.37, 0]} rt={0.05} rb={0.12} h={0.06} c="#7dd3fc" seg={8} />
    </group>
  );
}

export function Plant({ big = false }: { big?: boolean }) {
  const k = big ? 1.3 : 1;
  return (
    <group scale={k}>
      <Cyl p={[0, 0, 0]} rt={0.2} rb={0.15} h={0.38} c="#e7e5e4" seg={7} />
      <Cyl p={[0, 0.36, 0]} rt={0.18} rb={0.18} h={0.02} c="#57381f" seg={7} />
      <Ico p={[0, 0.66, 0]} rad={0.28} c="#3f8f4f" />
      <Ico p={[0.12, 0.86, 0.05]} rad={0.18} c="#57a85a" />
      <Ico p={[-0.1, 0.8, -0.08]} rad={0.16} c="#2f7a43" />
    </group>
  );
}

export function Tree() {
  return (
    <group>
      <Cyl p={[0, 0, 0]} rt={0.27} rb={0.21} h={0.5} c="#d6d3d1" seg={8} />
      <Cyl p={[0, 0.48, 0]} rt={0.25} rb={0.25} h={0.02} c="#57381f" seg={8} />
      <Cyl p={[0, 0.5, 0]} rt={0.035} rb={0.05} h={1.1} c="#6b4423" seg={5} />
      <Ico p={[0, 1.65, 0]} rad={0.42} c="#2f7a43" />
      <Ico p={[0.22, 1.38, 0.1]} rad={0.3} c="#3f8f4f" />
      <Ico p={[-0.2, 1.42, -0.12]} rad={0.28} c="#4a9e55" />
      <Ico p={[0, 1.98, 0.05]} rad={0.25} c="#57a85a" />
    </group>
  );
}

export function Planter() {
  return (
    <group>
      <Box p={[0, 0, 0]} s={[1.3, 0.45, 1.3]} c="#9ca3af" />
      <Box p={[0, 0.45, 0]} s={[1.18, 0.03, 1.18]} c="#4d7c0f" />
      <group position={[0, 0.45, 0]} scale={0.8}>
        <Tree />
      </group>
      {[[-0.4, -0.4], [0.42, 0.35], [-0.38, 0.4]].map(([x, z]) => <Ico key={`${x}${z}`} p={[x, 0.6, z]} rad={0.16} c="#65a30d" />)}
    </group>
  );
}

export function Rack() {
  return (
    <group>
      <Box p={[0, 0, 0]} s={[0.62, 1.9, 0.7]} c="#111827" rough={0.5} />
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i}>
          <Box p={[0, 0.15 + i * 0.21, 0.351]} s={[0.54, 0.16, 0.005]} c="#1f2937" shadow={false} />
          <Box p={[-0.2 + (i % 3) * 0.04, 0.2 + i * 0.21, 0.355]} s={[0.025, 0.025, 0.004]} c={i % 3 ? '#22c55e' : '#38bdf8'} shadow={false} />
        </group>
      ))}
    </group>
  );
}

export function Bookshelf() {
  const books = ['#ef4444', '#3b82f6', '#eab308', '#22c55e', '#a855f7', '#f97316', '#14b8a6'];
  return (
    <group>
      <Box p={[0, 0, 0]} s={[1.8, 1.6, 0.4]} c="#8a5a35" />
      {[0.4, 0.8, 1.2].map((y, r) => (
        <group key={y}>
          <Box p={[0, y, 0.02]} s={[1.7, 0.03, 0.36]} c="#6b4423" />
          {Array.from({ length: 9 }, (_, i) => (
            <Box key={i} p={[-0.75 + i * 0.17 + (r % 2) * 0.03, y + 0.03, 0.05]} s={[0.1, 0.22 + ((i * 7 + r) % 3) * 0.04, 0.24]} c={books[(i + r * 3) % books.length]} />
          ))}
        </group>
      ))}
    </group>
  );
}

export function Printer() {
  return (
    <group>
      <Box p={[0, 0, 0]} s={[0.9, 0.7, 0.6]} c="#e5e7eb" />
      <Box p={[0, 0.7, 0]} s={[0.8, 0.18, 0.5]} c="#f8fafc" />
      <Box p={[0.2, 0.88, 0.1]} s={[0.25, 0.01, 0.18]} c="#ffffff" />
      <Box p={[-0.3, 0.86, 0.15]} s={[0.12, 0.03, 0.08]} c="#38bdf8" shadow={false} />
    </group>
  );
}
