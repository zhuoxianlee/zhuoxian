import { useEffect, useRef, useState } from 'react';
import { FileText, Landmark, Loader2, Paperclip, Send, Square, Users, X } from 'lucide-react';
import { useOffice } from '../store/useOffice';
import { askCouncil, askTeam, getSampler } from '../sim/mission';
import { resetOffice } from '../sim/demoPlayer';
import { ACCEPT } from '../lib/docText';
import { uploadFiles } from '../sim/uploads';

/** Bottom bar: ask the office (Team or 9-Council), attach PDF / Word / PowerPoint, or talk to one employee. */
export function Composer() {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'team' | 'council'>('team');
  const [hasClaude, setHasClaude] = useState<boolean | null>(null);
  const [uploading, setUploading] = useState(0);
  const [uploadErr, setUploadErr] = useState<string>();
  const status = useOffice((s) => s.mission.status);
  const camera = useOffice((s) => s.camera);
  const attachments = useOffice((s) => s.attachments);
  const target = useOffice((s) => (s.askTarget ? s.agents[s.askTarget] : undefined));
  const box = useRef<HTMLTextAreaElement>(null);
  const fileIn = useRef<HTMLInputElement>(null);
  const busy = status === 'thinking' || status === 'running';

  useEffect(() => {
    void getSampler().then((s) => setHasClaude(!!s));
  }, []);
  useEffect(() => {
    if (target) {
      setMode('team');
      box.current?.focus();
    }
  }, [target]);

  const send = () => {
    const q = text.trim();
    if (!q || busy) return;
    void (mode === 'team' ? askTeam(q, target?.id) : askCouncil(q));
  };
  const pick = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploadErr(undefined);
    setUploading((n) => n + files.length);
    const errs = await uploadFiles(Array.from(files));
    setUploading((n) => Math.max(0, n - files.length));
    if (errs.length) setUploadErr(errs.join(' '));
    if (fileIn.current) fileIn.current.value = '';
  };

  if (camera === 'walk') return null;
  return (
    <div className="pointer-events-auto absolute bottom-3 left-3 right-3 z-20 md:right-[372px]">
      <div className="mx-auto flex max-w-[680px] flex-col gap-2 rounded-2xl border border-white/15 bg-slate-900/70 p-2 text-white shadow-2xl backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-1.5 px-1 text-[11px]">
          <button onClick={() => setMode('team')} className={`flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${mode === 'team' ? 'bg-sky-500 text-white' : 'text-slate-300 hover:bg-white/10'}`}>
            <Users className="h-3.5 w-3.5" /> Distribute to team
          </button>
          <button onClick={() => setMode('council')} className={`flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${mode === 'council' ? 'bg-amber-500 text-slate-900' : 'text-slate-300 hover:bg-white/10'}`}>
            <Landmark className="h-3.5 w-3.5" /> Ask the 9-Council
          </button>
          {target && mode === 'team' && (
            <span className="flex items-center gap-1 rounded-md px-2 py-1 font-semibold" style={{ background: target.color }}>
              To: {target.name}
              <button onClick={() => useOffice.getState().set({ askTarget: undefined })} title="Ask the whole team instead" className="rounded hover:bg-black/20">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          <span className="ml-auto truncate text-slate-400">
            {hasClaude === null ? '' : hasClaude ? 'Answers come from Claude on your account' : 'Offline: team mode shows a simulated plan'}
          </span>
        </div>
        {(attachments.length > 0 || uploading > 0 || uploadErr) && (
          <div className="flex flex-wrap items-center gap-1.5 px-1">
            {attachments.map((a) => (
              <span key={a.id} className="flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 text-[11px]" title={`${a.chars.toLocaleString()} characters`}>
                <FileText className="h-3.5 w-3.5 text-cyan-300" />
                <span className="max-w-[160px] truncate">{a.name}</span>
                <span className="text-slate-400">· {a.pages} {a.kind === 'pptx' ? 'slides' : 'pages'}</span>
                <button onClick={() => useOffice.getState().set({ attachments: useOffice.getState().attachments.filter((x) => x.id !== a.id) })} title="Remove" className="rounded hover:bg-white/20">
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {uploading > 0 && (
              <span className="flex items-center gap-1 text-[11px] text-slate-300"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Reading {uploading} file{uploading > 1 ? 's' : ''}…</span>
            )}
            {uploadErr && <span className="text-[11px] text-rose-300">{uploadErr}</span>}
          </div>
        )}
        <div className="flex items-end gap-2">
          <input ref={fileIn} id="office-upload" type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => void pick(e.target.files)} />
          <button onClick={() => fileIn.current?.click()} disabled={busy} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40" title="Attach PDF, Word (.docx) or PowerPoint (.pptx)">
            <Paperclip className="h-4 w-4" />
          </button>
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
            placeholder={
              target ? `Ask ${target.name}…` : mode === 'team' ? (attachments.length ? 'Ask about the attached files, e.g. "Summarize the key points"' : 'Ask a question or give a task, or attach a PDF / Word / PPT') : 'A decision to debate, e.g. "要不要这学期多修一门计量经济学？"'
            }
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
