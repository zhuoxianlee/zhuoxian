import { councilMemberFromHeading } from './roster';

export interface ParsedLine { memberId: string; phase: 1 | 2 | 3; text: string; sub: string[] }

/**
 * Parse a 9-Council markdown answer (format from the anthropic-skills:council skill):
 *   # 🏛️ Claude 9-Council：<topic>
 *   ### 1. 本质与基准
 *   - **[第一性思考者]**：…
 *     - 【事实】…
 */
export function parseCouncilMarkdown(md: string): { topic?: string; lines: ParsedLine[] } {
  const lines: ParsedLine[] = [];
  let phase: 1 | 2 | 3 = 1;
  let topic: string | undefined;
  let cur: ParsedLine | undefined;
  const clean = (s: string) => s.replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const h1 = line.match(/^#\s+.*?council[：:]\s*(.+)$/i);
    if (h1) {
      topic = clean(h1[1]);
      continue;
    }
    const h3 = line.match(/^#{2,4}\s*([123])[.、]/);
    if (h3) {
      phase = Number(h3[1]) as 1 | 2 | 3;
      cur = undefined;
      continue;
    }
    const m = line.match(/^\s*[-*]\s*\*\*\[([^\]]+)\]\*\*\s*[：:]?\s*(.*)$/);
    if (m) {
      const member = councilMemberFromHeading(m[1]);
      if (member) {
        cur = { memberId: member.id, phase, text: clean(m[2]), sub: [] };
        lines.push(cur);
        continue;
      }
    }
    const sub = line.match(/^\s+(?:[-*]|\d+[.)、])\s*(.+)$/);
    if (sub && cur) cur.sub.push(clean(line.trim().replace(/^[-*]\s*/, '')));
  }
  return { topic, lines };
}
