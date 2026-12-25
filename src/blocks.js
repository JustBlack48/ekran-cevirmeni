// Markdown'ı Word, PDF ve PowerPoint'in ortak kullandığı bloklara çevirir.
export function runs(s) {
  const out = [], re = /\*\*(.+?)\*\*|__(.+?)__|(?<![\w*])\*([^*\s][^*]*?)\*(?!\*)|`([^`]+)`|\[([^\]]+)\]\((https?:[^\s)]+)\)/g; let i = 0, m;
  const add = (t, o = {}) => t && out.push({ t, ...o });
  while ((m = re.exec(s))) { add(s.slice(i, m.index)); m[1] || m[2] ? add(m[1] || m[2], { b: 1 }) : m[3] ? add(m[3], { i: 1 }) : m[4] ? add(m[4], { c: 1 }) : add(m[5], { u: m[6] }); i = re.lastIndex; }
  add(s.slice(i)); return out.length ? out : [{ t: '' }];
}
export const flat = s => runs(String(s)).map(r => r.t).join('');
const LI = /^(\s*)([-*•]|\d+[.)])\s+(.*)/, cells = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, ' '));
export function blocks(src) {
  const L = String(src || '').replace(/\r/g, '').split('\n'), out = []; let i = 0, list = 0;
  const isT = k => L[k]?.includes('|') && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(L[k + 1] || '') && L[k + 1].includes('|');
  while (i < L.length) {
    const l = L[i]; let m;
    if (!l.trim()) { i++; continue; }
    if (/^\s*```/.test(l)) { const b = []; i++; while (i < L.length && !/^\s*```/.test(L[i])) b.push(L[i++]); i++; out.push({ k: 'code', t: b.join('\n') }); continue; }
    if (/^\s*(\\pagebreak|<pagebreak\s*\/?>|---sayfa---)\s*$/i.test(l)) { out.push({ k: 'break' }); i++; continue; }
    if (/^\s*([-*_])\1{2,}\s*$/.test(l)) { out.push({ k: 'hr' }); i++; continue; }
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { out.push({ k: 'h', n: m[1].length, r: runs(m[2]) }); i++; continue; }
    if ((m = l.match(/^\s*!\[([^\]]*)\]\(foto:(\d+|son)\)\s*$/i))) { out.push({ k: 'img', alt: m[1], id: m[2].toLowerCase() }); i++; continue; }
    if (isT(i)) { const h = cells(l), rows = []; i += 2; while (i < L.length && L[i].includes('|')) rows.push(cells(L[i++])); out.push({ k: 'table', rows: [h, ...rows.map(r => h.map((_, j) => r[j] ?? ''))] }); continue; }
    if (LI.test(l)) { list++; const items = [], ol = /\d/.test(l.match(LI)[2]); while (i < L.length && (m = L[i].match(LI))) { const lv = Math.min(3, Math.floor(m[1].replace(/\t/g, '  ').length / 2)), o = /\d/.test(m[2]); if (!lv && o !== ol) break; items.push({ lv, ol: o, r: runs(m[3]) }); i++; } out.push({ k: 'list', id: list, ol, items }); continue; }
    if (/^\s*>\s?/.test(l)) { const b = []; while (i < L.length && /^\s*>/.test(L[i])) b.push(L[i++].replace(/^\s*>\s?/, '')); out.push({ k: 'quote', r: runs(b.join(' ')) }); continue; }
    if ((m = l.match(/^\s*->\s*(.*?)\s*(<-)?\s*$/))) { out.push({ k: 'p', a: m[2] ? 'center' : 'right', lines: [runs(m[1])] }); i++; continue; }
    const p = []; do p.push(runs(L[i++].trim())); while (i < L.length && L[i].trim() && !LI.test(L[i]) && !isT(i) && !/^\s*(#{1,6}\s|```|>|->|\\pagebreak|!\[)/.test(L[i]));
    out.push({ k: 'p', lines: p });
  }
  return out;
}
