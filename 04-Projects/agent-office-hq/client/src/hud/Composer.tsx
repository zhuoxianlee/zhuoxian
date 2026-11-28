import { useEffect, useRef, useState } from 'react';
import { Landmark, Send, Square, Users } from 'lucide-react';
import { useOffice } from '../store/useOffice';
import { askCouncil, askTeam, getSampler } from '../sim/mission';
import { resetOffice } from '../sim/demoPlayer';

/** Bottom bar: ask the office a question; the Lead distributes it (Team) or the 9-Council debates it. */
export function Composer() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'team' | 'council'>('team');
  const [hasClaude, setHasClaude] = useState<boolean | null>(null);
  const status = useOffice((s) => s.mission.status);
  const camera = useOffice((s) => s.camera);
  const box = useRef<HTMLTextAreaElement>(null);
  const busy = status === 'thinking' || status === 'running';

  useEffect(() => {
    void getSampler().then((s) => setHasClaude(!!s));
  }, []);

  const send = () => {
    const q = text.trim();
    if (!q || busy) return;
    void (mode === 'team' ? askTeam(q) : askCouncil(q));
  };

  if (camera === 'walk') return null;
  return (
    <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 md:right-[372px]">
      <div className="mx-auto flex max-w-[680px] flex-col gap-2 rounded-2xl border border-white/15 bg-slate-900/70 p-2 text-white shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-1.5 px-1 text-[11px]">
          <button onClick={() => setMode('team')} className={`flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${mode === 'team' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:bg-white/10'}`}>
            <Users className="h-3.5 w-3.5" /> Distribute to team
          </button>
          <button onClick={() => setMode('council')} className={`flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${mode === 'council' ? 'bg-amber-500 text-slate-900' : 'text-slate-300 hover:bg-white/10'}`}>
            <Landmark className="h-3.5 w-3.5" /> Ask the 9-Council
          </button>
          <span className="ml-auto truncate text-slate-400">
            {hasClaude === null ? '' : hasClaude ? 'Answers come from Claude on your account' : 'Offline: team mode shows a simulated plan'}
          </span>
        </div>
        <div className="flex items-end gap-2">
          <label htmlFor="office-question" className="sr-only">Question or task for the office</label>
          <textarea
            id="office-question"
            ref={box}
            rows={1}
            value={text}
            disabled={busy}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={mode === 'team' ? 'Ask a question or give a task, e.g. "Explain the Heckscher-Ohlin theory with an example"' : 'A decision to debate, e.g. "要不要这学期多修一门计量经济学？"'}
            className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none disabled:opacity-60"
          />
          {busy ? (
            <button onClick={resetOffice} className="flex h-10 items-center gap-1.5 rounded-xl bg-rose-500 px-3 text-sm font-semibold hover:bg-rose-400" title="Stop and reset the office">
              <Square className="h-4 w-4" /> Stop
            </button>
          ) : (
            <button onClick={send} disabled={!text.trim()} className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold disabled:opacity-40 ${mode === 'team' ? 'bg-sky-500 hover:bg-sky-400' : 'bg-amber-500 text-slate-900 hover:bg-amber-400'}`}>
              <Send className="h-4 w-4" /> Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
