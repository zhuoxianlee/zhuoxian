import { useOffice, type DemoKind } from '../store/useOffice';
import { applyRaw, later, resetDirector } from './director';
import { COUNCIL_RUN, FEATURE_BUILD, SCENARIO_LENGTH, type Step } from './scenarios';
import { apiBase } from '../net/endpoints';

let progressTimer: ReturnType<typeof setInterval> | undefined;

/** Send a raw hook payload: through the live server when connected (round-trips over WS), else locally. */
export async function emit(ev: Record<string, unknown>) {
  if (useOffice.getState().connection === 'live') {
    try {
      const res = await fetch(`${apiBase()}/api/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ev),
      });
      if (res.ok) return;
    } catch {
      /* fall through to local */
    }
  }
  applyRaw(ev);
}

export function playDemo(kind: Exclude<DemoKind, null>) {
  stopDemo();
  resetDirector();
  const steps: Step[] = kind === 'feature' ? FEATURE_BUILD : COUNCIL_RUN;
  const total = SCENARIO_LENGTH[kind];
  const t0 = performance.now();
  useOffice.getState().set({ demo: kind, demoProgress: 0 });
  for (const s of steps) later(s.t * 1000 + 600, () => void emit(s.ev));
  progressTimer = setInterval(() => {
    const p = (performance.now() - t0) / 1000 / total;
    if (p >= 1) {
      useOffice.getState().set({ demo: null, demoProgress: 1 });
      stopDemo(false);
    } else useOffice.getState().set({ demoProgress: p });
  }, 250);
}

export function stopDemo(clear = true) {
  if (progressTimer) clearInterval(progressTimer);
  progressTimer = undefined;
  if (clear) useOffice.getState().set({ demo: null, demoProgress: 0 });
}

export function resetOffice() {
  stopDemo();
  resetDirector();
}
