// Canvas painters for monitors and wall screens. Pure 2D canvas → THREE.CanvasTexture.
const CODE = [
  ['kw', 'export'], ['kw', 'type'], ['ty', 'Priority'], ['op', '='], ['st', "'low' | 'med' | 'high'"],
  ['kw', 'const'], ['id', 'rank'], ['op', '='], ['fn', 'priorityRank'], ['op', '(todo)'],
  ['kw', 'return'], ['id', 'todos'], ['op', '.'], ['fn', 'sort'], ['op', '((a, b) =>'],
  ['kw', 'await'], ['id', 'db'], ['op', '.'], ['fn', 'insert'], ['op', '(todos)'],
  ['kw', 'if'], ['op', '(!'], ['id', 'todo'], ['op', '.'], ['id', 'priority'], ['op', ')'],
  ['kw', 'function'], ['fn', 'PriorityBadge'], ['op', '({ level })'], ['kw', 'import'], ['ty', 'React'],
] as const;
const COLORS: Record<string, string> = { kw: '#c084fc', ty: '#67e8f9', op: '#cbd5e1', st: '#86efac', id: '#e2e8f0', fn: '#fcd34d' };

function codeLine(seed: number) {
  const n = 2 + (seed % 4);
  const out: { c: string; t: string }[] = [];
  for (let k = 0; k < n; k++) {
    const [kind, t] = CODE[(seed * 7 + k * 13) % CODE.length];
    out.push({ c: COLORS[kind], t });
  }
  return { indent: (seed * 3) % 4, parts: out };
}

export type ScreenMode = 'idle' | 'code' | 'terminal' | 'read';

export function paintMonitor(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, mode: ScreenMode, label: string, accent: string) {
  ctx.fillStyle = mode === 'terminal' ? '#04070a' : '#0b1220';
  ctx.fillRect(0, 0, w, h);
  if (mode === 'idle') {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(1, '#1e293b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(t * 0.8);
    ctx.beginPath();
    ctx.moveTo(w / 2, h / 2 - 22);
    ctx.lineTo(w / 2 + 22, h / 2 + 14);
    ctx.lineTo(w / 2 - 22, h / 2 + 14);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#64748b';
    ctx.font = '14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('agent office hq', w / 2, h - 18);
    ctx.textAlign = 'left';
    return;
  }
  // title bar
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, w, 20);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 18, w, 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 12px monospace';
  ctx.fillText(label.slice(0, 34), 8, 14);
  ctx.font = '12px monospace';
  if (mode === 'terminal') {
    const lines = [
      `$ ${label.replace(/^Bash\s*/, '')}`,
      '> running…',
      ...Array.from({ length: 12 }, (_, i) => {
        const k = Math.floor(t * 6) + i;
        return k % 5 === 0 ? `  ✓ suite ${k % 9} passed` : k % 7 === 0 ? '  ⏱ 132ms' : `  · ${['compile', 'resolve', 'bundle', 'lint', 'assert'][k % 5]} ok`;
      }),
    ];
    const scroll = Math.floor(t * 6) % 4;
    lines.slice(scroll, scroll + 9).forEach((l, i) => {
      ctx.fillStyle = i === 0 ? '#4ade80' : l.includes('✓') ? '#86efac' : '#94a3b8';
      ctx.fillText(l, 8, 38 + i * 14);
    });
    if (Math.floor(t * 2) % 2) {
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(8, h - 16, 8, 12);
    }
    return;
  }
  const speed = mode === 'code' ? 3.5 : 1.2;
  const off = Math.floor(t * speed);
  for (let i = 0; i < 9; i++) {
    const ln = off + i;
    const { indent, parts } = codeLine(ln);
    const y = 38 + i * 14;
    ctx.fillStyle = '#475569';
    ctx.fillText(String(ln % 300).padStart(3, ' '), 4, y);
    let x = 34 + indent * 12;
    const typed = i === 8 && mode === 'code' ? (t * 18) % 40 : 999;
    let chars = 0;
    for (const p of parts) {
      const txt = chars + p.t.length > typed ? p.t.slice(0, Math.max(0, typed - chars)) : p.t;
      chars += p.t.length + 1;
      ctx.fillStyle = p.c;
      ctx.fillText(txt, x, y);
      x += ctx.measureText(p.t + ' ').width;
    }
  }
  if (mode === 'code') {
    ctx.fillStyle = 'rgba(56,189,248,0.18)';
    ctx.fillRect(30, 38 + 7 * 14 + 3, w - 34, 14);
  }
}

export function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number, maxLines = 6) {
  const words = /[一-鿿]/.test(text) ? Array.from(text) : text.split(' ');
  const sep = /[一-鿿]/.test(text) ? '' : ' ';
  let line = '';
  let n = 0;
  for (const w of words) {
    const test = line ? line + sep + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + n * lineH);
      n++;
      line = w;
      if (n >= maxLines) return n;
    } else line = test;
  }
  if (line) ctx.fillText(n === maxLines - 1 && line.length > 40 ? line.slice(0, 40) + '…' : line, x, y + n * lineH);
  return n + 1;
}
