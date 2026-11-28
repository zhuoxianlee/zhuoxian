import { Check, Hand, X } from 'lucide-react';
import { useOffice } from '../store/useOffice';

export function ApprovalBanner() {
  const approvals = useOffice((s) => s.approvals);
  const agents = useOffice((s) => s.agents);
  const live = useOffice((s) => s.connection === 'live' && !s.demo);
  if (!approvals.length) return null;
  const resolve = (agentId: string) => {
    const s = useOffice.getState();
    s.resolveApproval(agentId);
    if (s.agents[agentId]?.override === 'WaitingApproval') s.patchAgent(agentId, { override: undefined });
  };
  return (
    <div className="pointer-events-auto absolute left-1/2 top-[72px] z-20 flex w-[min(560px,calc(100%-24px))] -translate-x-1/2 flex-col gap-2 md:left-[calc(50%-180px)]">
      {approvals.map((ap) => {
        const a = agents[ap.agentId];
        return (
          <div key={ap.id} className="flex items-center gap-3 rounded-xl border border-amber-300/60 bg-amber-500/25 px-3 py-2 text-amber-50 shadow-[0_0_30px_rgba(245,158,11,0.35)] backdrop-blur-xl">
            <Hand className="h-5 w-5 shrink-0 animate-bounce text-amber-300" />
            <div className="min-w-0 flex-1 text-xs">
              <div className="font-bold">
                {a?.name ?? ap.agentId} is waiting for approval
              </div>
              <div className="truncate font-mono text-amber-100/90">{ap.detail ?? ap.tool}</div>
              {live && <div className="text-[10px] text-amber-200/80">Approve or deny in your Claude Code terminal — this banner only mirrors it.</div>}
            </div>
            <button
              className="flex items-center gap-1 rounded-lg bg-emerald-500/80 px-2 py-1 text-xs font-semibold hover:bg-emerald-500"
              onClick={() => {
                useOffice.getState().pushFeed({ ts: Date.now(), agentId: ap.agentId, kind: 'approval', text: `approved: ${ap.detail ?? ap.tool}` });
                resolve(ap.agentId);
              }}
            >
              <Check className="h-3.5 w-3.5" /> {live ? 'Dismiss' : 'Approve'}
            </button>
            {!live && (
              <button className="rounded-lg bg-white/10 p-1 hover:bg-white/20" onClick={() => resolve(ap.agentId)} title="Deny">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
