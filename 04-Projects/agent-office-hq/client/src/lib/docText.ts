// Turn an uploaded PDF / Word (.docx) / PowerPoint (.pptx) / text file into plain text, entirely in the browser.
import { strFromU8, unzipSync } from 'fflate';
import type { Attachment } from '../store/useOffice';

export const ACCEPT = '.pdf,.docx,.pptx,.txt,.md,.csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/markdown,text/csv';
const MAX_BYTES = 25 * 1024 * 1024;

export class DocError extends Error {}

function decode(xml: string) {
  return xml
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

function tidy(t: string) {
  return t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function pdfText(buf: ArrayBuffer) {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.js?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), isEvalSupported: false }).promise;
  const parts: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    let line = '';
    const lines: string[] = [];
    for (const item of content.items) {
      if (!('str' in item)) continue;
      line += item.str;
      if (item.hasEOL) {
        lines.push(line);
        line = '';
      }
    }
    if (line) lines.push(line);
    parts.push(`[Page ${i}]\n${lines.join('\n')}`);
  }
  const pages = doc.numPages;
  await doc.destroy();
  return { text: tidy(parts.join('\n\n')), pages };
}

function docxText(buf: ArrayBuffer) {
  const files = unzipSync(new Uint8Array(buf), { filter: (f) => f.name === 'word/document.xml' });
  const xml = files['word/document.xml'];
  if (!xml) throw new DocError('This .docx has no document body.');
  const s = strFromU8(xml)
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<w:br[^>]*\/>/g, '\n')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '');
  const text = tidy(decode(s));
  return { text, pages: Math.max(1, Math.round(text.length / 3000)) };
}

function pptxText(buf: ArrayBuffer) {
  const files = unzipSync(new Uint8Array(buf), { filter: (f) => /^ppt\/slides\/slide\d+\.xml$/.test(f.name) });
  const names = Object.keys(files).sort((a, b) => Number(a.match(/\d+/g)!.pop()) - Number(b.match(/\d+/g)!.pop()));
  if (!names.length) throw new DocError('This .pptx has no slides.');
  const slides = names.map((n, i) => {
    const paras = strFromU8(files[n])
      .split(/<\/a:p>/)
      .map((p) => Array.from(p.matchAll(/<a:t>([^<]*)<\/a:t>/g), (m) => m[1]).join(''))
      .filter((t) => t.trim());
    return `[Slide ${i + 1}]\n${decode(paras.join('\n'))}`;
  });
  return { text: tidy(slides.join('\n\n')), pages: names.length };
}

/** Extract text from one file. Throws DocError with a viewer-facing message. */
export async function extractText(file: File): Promise<Attachment> {
  if (file.size > MAX_BYTES) throw new DocError(`${file.name} is larger than 25 MB.`);
  const name = file.name;
  const ext = name.toLowerCase().split('.').pop() ?? '';
  if (ext === 'doc' || ext === 'ppt') throw new DocError(`${name} is an old Office format. Save it as .${ext}x and upload again.`);
  const buf = await file.arrayBuffer();
  let r: { text: string; pages: number };
  let kind: Attachment['kind'];
  try {
    if (ext === 'pdf' || file.type === 'application/pdf') {
      kind = 'pdf';
      r = await pdfText(buf);
    } else if (ext === 'docx') {
      kind = 'docx';
      r = docxText(buf);
    } else if (ext === 'pptx') {
      kind = 'pptx';
      r = pptxText(buf);
    } else if (['txt', 'md', 'csv'].includes(ext) || file.type.startsWith('text/')) {
      kind = 'text';
      const text = tidy(new TextDecoder().decode(buf));
      r = { text, pages: Math.max(1, Math.round(text.length / 3000)) };
    } else {
      throw new DocError(`${name}: only PDF, Word (.docx), PowerPoint (.pptx) and text files are supported.`);
    }
  } catch (e) {
    if (e instanceof DocError) throw e;
    const msg = String((e as Error)?.message ?? e);
    throw new DocError(/password/i.test(msg) ? `${name} is password-protected.` : `${name} could not be read (${msg.slice(0, 80)}).`);
  }
  if (!r.text.trim()) throw new DocError(`${name} has no selectable text (a scanned image PDF cannot be read here).`);
  return { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, name, kind, pages: r.pages, chars: r.text.length, text: r.text };
}

/** Attachments as prompt context, capped so the whole prompt stays well under the sample limit. */
export function attachmentContext(list: Attachment[], budget = 60_000): string {
  if (!list.length) return '';
  const per = Math.floor(budget / list.length);
  return (
    '\n\nAttached documents (read them; quote page or slide numbers when you use them):\n' +
    list
      .map((a) => `=== ${a.name} (${a.kind.toUpperCase()}, ${a.pages} ${a.kind === 'pptx' ? 'slides' : 'pages'}) ===\n${a.text.length > per ? a.text.slice(0, per) + '\n[…truncated]' : a.text}`)
      .join('\n\n')
  );
}
