import { useEffect } from 'react';
import { OfficeScene } from './scene/OfficeScene';
import { TopBar } from './hud/TopBar';
import { Inspector } from './hud/Inspector';
import { ApprovalBanner } from './hud/ApprovalBanner';
import { CouncilPanel } from './hud/CouncilPanel';
import { Legend, WalkOverlay } from './hud/Overlays';
import { Composer } from './hud/Composer';
import { MissionPanel } from './hud/MissionPanel';
import { useHookSocket } from './net/useHookSocket';
import { useOffice } from './store/useOffice';
import { startAmbient } from './sim/director';
import { loadRoutines } from './sim/routines';
import { uploadFiles } from './sim/uploads';

export default function App() {
  useHookSocket();
  useEffect(() => {
    startAmbient();
    void loadRoutines(false); // silent: only when you already allowed the connector
    const over = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.files.length) return;
      e.preventDefault();
      void uploadFiles(Array.from(e.dataTransfer.files));
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      e.preventDefault();
      const s = useOffice.getState();
      if (s.camera === 'walk' && document.pointerLockElement) document.exitPointerLock();
      s.setCamera(s.camera === 'director' ? 'walk' : 'director');
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#cfdbe6]">
      <OfficeScene />
      <div className="pointer-events-none absolute inset-0">
        <TopBar />
        <ApprovalBanner />
        <Inspector />
        <CouncilPanel />
        <MissionPanel />
        <Composer />
        <Legend />
        <WalkOverlay />
      </div>
    </div>
  );
}
