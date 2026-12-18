import { useOffice } from '../store/useOffice';
import { DocError, extractText } from '../lib/docText';
import { emit } from './demoPlayer';

const READER = 'council-facts'; // 事实研究员 reads every uploaded document in the Document Lab

/** Read files in the browser; the Fact Researcher walks to the Document Lab and "reads" each one. Returns error messages. */
export async function uploadFiles(files: File[]): Promise<string[]> {
  const errs: string[] = [];
  for (const f of files) {
    const input = { file_path: f.name };
    await emit({ hook_event_name: 'PreToolUse', session_id: 'uploads', agent_id: READER, agent_type: 'research', tool_name: 'Read', tool_input: input });
    try {
      const a = await extractText(f);
      const st = useOffice.getState();
      st.set({ attachments: [...st.attachments.filter((x) => x.name !== a.name), a].slice(-6) });
      st.pushFeed({ ts: Date.now(), agentId: READER, kind: 'tool', text: `📄 ${a.name}: ${a.pages} ${a.kind === 'pptx' ? 'slides' : 'pages'}, ${a.chars.toLocaleString()} characters ready` });
      await emit({ hook_event_name: 'PostToolUse', session_id: 'uploads', agent_id: READER, agent_type: 'research', tool_name: 'Read', tool_input: input, tool_response: { success: true } });
    } catch (e) {
      errs.push(e instanceof DocError ? e.message : `${f.name} could not be read.`);
      await emit({ hook_event_name: 'PostToolUse', session_id: 'uploads', agent_id: READER, agent_type: 'research', tool_name: 'Read', tool_input: input, tool_response: { success: false } });
    }
  }
  return errs;
}
