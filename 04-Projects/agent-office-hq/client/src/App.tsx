import { useEffect } from 'react';
import { OfficeScene } from './scene/OfficeScene';
import { TopBar } from './hud/TopBar';
import { Inspector } from './hud/Inspector';
import { ApprovalBanner } from './hud/ApprovalBanner';
import { CouncilPanel } from './hud/CouncilPanel';
import { Legend, WalkOverlay } from './hud/Overlays';
import { useHookSocket } from './net/useHookSocket';
import { useOffice } from './store/useOffice';
import { startAmbient } from './sim/director';

export default function App() {
  useHookSocket();
  useEffect(() => {
    startAmbient();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      const s = useOffice.getState();
      if (s.camera === 'walk' && document.pointerLockElement) document.exitPointerLock();
      s.setCamera(s.camera === 'director' ? 'walk' : 'director');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#cfdbe6]">
      <OfficeScene />
      <div className="pointer-events-none absolute inset-0">
        <TopBar />
        <ApprovalBanner />
        <Inspector />
        <CouncilPanel />
        <Legend />
        <WalkOverlay />
      </div>
    </div>
  );
}
