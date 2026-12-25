// Dosya üretici. Büyük olduğu için ayrı paket; ilk dosya istendiğinde yüklenir.
import writeExcelFile from 'write-excel-file/browser';
import * as D from 'docx';
import PptxGenJS from 'pptxgenjs';
import pdfMake from 'pdfmake/build/pdfmake.min.js';
import vfs from 'pdfmake/build/vfs_fonts.js';
import { blocks, runs, flat } from './blocks.js';
import { cell } from './cells.js';
import { md, esc, plain } from './text.js';
(pdfMake.addVirtualFileSystem || (v => pdfMake.vfs = v)).call(pdfMake, vfs.pdfMake?.vfs || vfs.default || vfs);
const hex = c => /^#?[0-9a-f]{6}$/i.test(c || '') ? c.replace('#', '').toUpperCase() : '1F4A37';
const dark = c => { const [r, g, b] = [0, 2, 4].map(i => parseInt(c.substr(i, 2), 16)); return r * .299 + g * .587 + b * .114 < 150; };
const tint = (c, k) => [0, 2, 4].map(i => Math.round(parseInt(c.substr(i, 2), 16) * k + 255 * (1 - k)).toString(16).padStart(2, '0')).join('').toUpperCase();
const total = r => /^(genel |ara )?toplam/i.test(flat(r[0] ?? '')), numeric = v => { const c = cell(v); return !!c && (c.type === Number || !!c.formula); };
const bytes = async b => new Uint8Array(b instanceof Blob ? await b.arrayBuffer() : b);
const tableOf = o => (o.sayfalar || []).filter(s => s.satirlar?.length || s.basliklar?.length).map(s => ({ k: 'table', name: s.ad, rows: [s.basliklar || [], ...(s.satirlar || [])].filter(r => r.length) }));
const title = o => (o.baslik || '').trim();

async function xlsx(o) {
  let T = tableOf(o); if (!T.length) T = blocks(o.icerik).filter(b => b.k === 'table'); if (!T.length) throw new Error('Tablo yok: sayfalar alanını doldur');
  const col = '#' + hex(o.renk), fg = dark(hex(o.renk)) ? '#FFFFFF' : '#111111', used = new Set();
  const sheets = T.map((t, i) => {
    let n = String(t.name || (T.length > 1 ? `Sayfa ${i + 1}` : 'Liste')).replace(/[\][:*?/\\]/g, ' ').trim().slice(0, 28) || `Sayfa ${i + 1}`; while (used.has(n.toLowerCase())) n = `${n.slice(0, 25)} ${i + 1}`; used.add(n.toLowerCase());
    const w = Math.max(...t.rows.map(r => r.length)), rows = t.rows.map((r, y) => Array.from({ length: w }, (_, x) => { if (!y) return { value: flat(r[x] ?? ''), type: String, fontWeight: 'bold', backgroundColor: col, color: fg, wrap: true, alignVertical: 'center' };
      const c = cell(r[x]); if (!c) return null; if (c.type === String && c.value) { c.value = flat(c.value); if (c.value.length > 60) c.wrap = true; } return total(r) ? { ...c, fontWeight: 'bold', topBorderStyle: 'thin' } : c; }));
    for (let x = 0; x < w; x++) { const f = rows.map(r => r[x]?.format).filter(q => q && /0\.00/.test(q) && !/%/.test(q)); if (f.length) rows.forEach(r => { if (r[x]?.formula && r[x].type === Number && !r[x].format) r[x].format = '#,##0.00'; }); }
    const columns = Array.from({ length: w }, (_, x) => ({ width: Math.min(60, Math.max(9, ...t.rows.slice(0, 500).map(r => /^=/.test(r[x] ?? '') ? 12 : flat(r[x] instanceof Date ? '00.00.0000' : r[x] ?? '').length + 3))) }));
    return { data: rows, sheet: n, columns, stickyRowsCount: 1 };
  });
  return bytes(await writeExcelFile(sheets).toBlob());
}

const all = o => { const b = blocks(o.icerik), t = title(o); if (t && !(b[0]?.k === 'h' && flat(b[0].r.map(r => r.t).join('')) === t)) b.unshift({ k: 'h', n: 0, r: runs(t) }); const T = tableOf(o); T.forEach(x => { if (x.name && T.length > 1) b.push({ k: 'h', n: 2, r: runs(x.name) }); b.push(x); }); if (!b.length) throw new Error('icerik boş'); return b; };

async function docx(o) {
  const C = hex(o.renk), A = { center: D.AlignmentType.CENTER, right: D.AlignmentType.RIGHT }, nums = [], B = all(o), long = (o.icerik || '').length > 6000;
  const R = (r, x = {}) => r.map(q => { const t = new D.TextRun({ text: q.t, bold: !!q.b || x.bold, italics: !!q.i || x.italics, ...(q.c ? { font: 'Consolas' } : {}), ...(x.color ? { color: x.color } : {}), ...(q.u ? { style: 'Hyperlink' } : {}) }); return q.u ? new D.ExternalHyperlink({ link: q.u, children: [t] }) : t; });
  const H = [D.HeadingLevel.TITLE, D.HeadingLevel.HEADING_1, D.HeadingLevel.HEADING_2, D.HeadingLevel.HEADING_3], kids = [];
  for (const b of B) {
    if (b.k === 'h') kids.push(new D.Paragraph({ heading: H[Math.min(3, b.n)], keepNext: true, children: R(b.r) }));
    else if (b.k === 'p') kids.push(new D.Paragraph({ alignment: A[b.a], children: b.lines.flatMap((l, i) => i ? [new D.TextRun({ break: 1 }), ...R(l)] : R(l)) }));
    else if (b.k === 'list') { const ref = 'l' + b.id; nums.push({ reference: ref, levels: [0, 1, 2, 3].map(l => ({ level: l, format: D.LevelFormat.DECIMAL, text: `%${l + 1}.`, alignment: D.AlignmentType.LEFT, style: { paragraph: { indent: { left: 500 * (l + 1), hanging: 360 } } } })) }); b.items.forEach(x => kids.push(new D.Paragraph({ ...(x.ol ? { numbering: { reference: ref, level: x.lv } } : { bullet: { level: x.lv } }), spacing: { after: 60 }, children: R(x.r) }))); }
    else if (b.k === 'quote') kids.push(new D.Paragraph({ indent: { left: 360 }, border: { left: { style: D.BorderStyle.SINGLE, size: 18, color: C, space: 10 } }, children: R(b.r, { italics: true }) }));
    else if (b.k === 'code') b.t.split('\n').forEach(l => kids.push(new D.Paragraph({ spacing: { after: 0 }, shading: { type: D.ShadingType.CLEAR, fill: 'F2F2F2' }, children: [new D.TextRun({ text: l || ' ', font: 'Consolas', size: 19 })] })));
    else if (b.k === 'hr') kids.push(new D.Paragraph({ border: { bottom: { style: D.BorderStyle.SINGLE, size: 6, color: 'BBBBBB', space: 1 } }, children: [] }));
    else if (b.k === 'break') kids.push(new D.Paragraph({ children: [new D.PageBreak()] }));
    else if (b.k === 'table') {
      const w = Math.max(...b.rows.map(r => r.length)), len = Array.from({ length: w }, (_, x) => Math.min(45, Math.max(7, ...b.rows.slice(0, 200).map(r => flat(r[x] ?? '').length)))), sum = len.reduce((a, c) => a + c), W = len.map(l => Math.round(9070 * l / sum)), ln = { style: D.BorderStyle.SINGLE, size: 4, color: 'C9C9C9' };
      kids.push(new D.Table({ width: { size: 9070, type: D.WidthType.DXA }, columnWidths: W, borders: { top: ln, bottom: ln, left: ln, right: ln, insideHorizontal: ln, insideVertical: ln }, rows: b.rows.map((r, y) => new D.TableRow({ tableHeader: !y, cantSplit: true, children: W.map((cw, x) => new D.TableCell({ width: { size: cw, type: D.WidthType.DXA }, margins: { top: 70, bottom: 70, left: 110, right: 110 }, ...(y ? {} : { shading: { type: D.ShadingType.CLEAR, fill: C } }), children: [new D.Paragraph({ spacing: { after: 0 }, alignment: y && numeric(r[x]) ? D.AlignmentType.RIGHT : undefined, children: R(runs(String(r[x] ?? '')), { bold: !y || total(r), ...(y ? {} : { color: dark(C) ? 'FFFFFF' : '111111' }) }) })] })) })) }), new D.Paragraph({ children: [] }));
    }
  }
  const hs = (size, before, after) => ({ run: { size, bold: true, color: dark(C) ? C : '222222', font: 'Calibri' }, paragraph: { spacing: { before, after } } });
  const doc = new D.Document({ creator: 'Irgat', title: title(o) || undefined, numbering: { config: nums },
    styles: { default: { document: { run: { font: 'Calibri', size: 22, language: { value: 'tr-TR' } }, paragraph: { spacing: { after: 140, line: 276 } } }, title: hs(44, 0, 220), heading1: hs(32, 320, 140), heading2: hs(26, 260, 110), heading3: hs(23, 200, 80) } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1418, bottom: 1418, left: 1418, right: 1418 } } }, ...(long ? { footers: { default: new D.Footer({ children: [new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: [new D.TextRun({ children: [D.PageNumber.CURRENT] })] })] }) } } : {}), children: kids }] });
  return bytes(await D.Packer.toBlob(doc));
}

async function pdf(o) {
  const C = '#' + hex(o.renk), hc = dark(hex(o.renk)) ? C : '#222222', long = (o.icerik || '').length > 6000;
  const R = r => r.map(q => ({ text: q.t, ...(q.b ? { bold: true } : {}), ...(q.i ? { italics: true } : {}), ...(q.c ? { background: '#eeeeee' } : {}), ...(q.u ? { link: q.u, color: '#1a56b0', decoration: 'underline' } : {}) }));
  const nest = (items, lv = 0) => { const out = []; for (let i = 0; i < items.length;) { if (items[i].lv > lv) { const s = []; while (i < items.length && items[i].lv > lv) s.push(items[i++]); out.push({ [s[0].ol ? 'ol' : 'ul']: nest(s, s[0].lv) }); } else out.push({ text: R(items[i++].r), margin: [0, 0, 0, 3] }); } return out; };
  const content = all(o).map(b => {
    if (b.k === 'h') return { text: R(b.r), fontSize: [24, 17, 14, 12][Math.min(3, b.n)], bold: true, color: hc, margin: [0, b.n ? 12 : 0, 0, b.n ? 5 : 12], headlineLevel: 1 };
    if (b.k === 'p') return { text: b.lines.flatMap((l, i) => i ? ['\n', ...R(l)] : R(l)), alignment: b.a, margin: [0, 0, 0, 8] };
    if (b.k === 'list') return { [b.ol ? 'ol' : 'ul']: nest(b.items), margin: [0, 0, 0, 8] };
    if (b.k === 'quote') return { table: { widths: ['*'], body: [[{ text: R(b.r), italics: true, margin: [8, 2, 0, 2] }]] }, layout: { hLineWidth: () => 0, vLineWidth: i => i ? 0 : 2.5, vLineColor: () => C }, margin: [0, 0, 0, 8] };
    if (b.k === 'code') return { table: { widths: ['*'], body: [[{ text: b.t, fontSize: 9, preserveLeadingSpaces: true, fillColor: '#f3f3f3', margin: [6, 5, 6, 5] }]] }, layout: 'noBorders', margin: [0, 0, 0, 8] };
    if (b.k === 'hr') return { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 467, y2: 0, lineWidth: .7, lineColor: '#bbbbbb' }], margin: [0, 6, 0, 10] };
    if (b.k === 'break') return { text: '', pageBreak: 'after' };
    const w = Math.max(...b.rows.map(r => r.length)), len = Array.from({ length: w }, (_, x) => Math.max(5, ...b.rows.slice(0, 200).map(r => flat(r[x] ?? '').length)));
    const long = Math.max(...len), big = w > 6 ? 8 : 10;
    return { fontSize: big, table: { headerRows: 1, dontBreakRows: true, widths: len.map(l => w > 6 ? '*' : l === long || l > 24 ? '*' : 'auto'), body: b.rows.map((r, y) => len.map((_, x) => ({ text: R(runs(String(r[x] ?? ''))), bold: !y || total(r), alignment: y && numeric(r[x]) ? 'right' : 'left', ...(y ? {} : { fillColor: C, color: dark(hex(o.renk)) ? '#fff' : '#111' }) }))) }, layout: { hLineWidth: () => .6, vLineWidth: () => 0, hLineColor: () => '#cccccc', paddingTop: () => 5, paddingBottom: () => 5, paddingLeft: () => 7, paddingRight: () => 7 }, margin: [0, 2, 0, 12] };
  });
  const dd = { pageSize: 'A4', pageMargins: [64, 60, 64, 60], info: { title: title(o) || o.ad, creator: 'Irgat' }, defaultStyle: { font: 'Roboto', fontSize: 11, lineHeight: 1.25 }, content, ...(long ? { footer: p => ({ text: String(p), alignment: 'center', fontSize: 9, margin: [0, 20, 0, 0] }) } : {}), pageBreakBefore: (n, q) => n.headlineLevel === 1 && (q.getFollowingNodesOnPage ? q.getFollowingNodesOnPage() : q).length === 0 && n.startPosition?.verticalRatio > .85 };
  const g = pdfMake.createPdf(dd); return bytes(await new Promise((ok, no) => { const r = g.getBuffer(ok); r?.then?.(ok, no); }));
}

function slidesFromText(o) {
  const S = []; let cur; for (const b of blocks(o.icerik)) {
    const tx = r => r.map(x => x.t).join('');
    if (b.k === 'h' && b.n <= 2) { S.push(cur = { baslik: tx(b.r), maddeler: [] }); continue; }
    if (!cur) S.push(cur = { baslik: title(o) || o.ad, maddeler: [] });
    if (b.k === 'list') b.items.forEach(x => cur.maddeler.push(tx(x.r))); else if (b.k === 'table') cur.tablo = { basliklar: b.rows[0], satirlar: b.rows.slice(1) }; else if (b.lines) b.lines.forEach(l => cur.maddeler.push(tx(l))); else if (b.r) cur.maddeler.push(tx(b.r));
  } return S;
}
async function pptx(o) {
  let S = (o.slaytlar?.length ? o.slaytlar : slidesFromText(o)); if (!S.length) throw new Error('slaytlar boş');
  if (title(o) && S[0].tur !== 'kapak') S = [{ tur: 'kapak', baslik: title(o), alt_baslik: o.alt_baslik }, ...S];
  S = S.flatMap(s => { const m = s.maddeler || []; if (m.length <= 8) return [s]; const out = []; for (let i = 0; i < m.length; i += 7) out.push({ ...s, maddeler: m.slice(i, i + 7), baslik: s.baslik + (i ? ' (devam)' : ''), ...(i ? { tablo: null, grafik: null, sag_maddeler: null } : {}) }); return out; });
  const P = new PptxGenJS(), C = hex(o.renk), on = dark(C) ? 'FFFFFF' : '1A1A1A', INK = '1E2422', MUT = '5E6A65', F = 'Calibri', tc = dark(C) ? C : INK; P.defineLayout({ name: 'G', width: 13.333, height: 7.5 }); P.layout = 'G'; P.title = title(o) || o.ad; P.author = 'Irgat';
  const size = (m, w, h, max) => { let f = max; const need = z => m.reduce((a, t) => a + Math.ceil(flat(t).length * z * .0072 / (w - .4)) * z / 72 * 1.2 + z / 72 * .5, 0); while (f > 12 && need(f) > h) f--; return f; };
  const list = (s, m, x, y, w, h, max = 22) => { const f = size(m, w, h, max); s.addText(m.map(t => ({ text: flat(t), options: { bullet: { indent: f * .9 }, paraSpaceAfter: f * .5, breakLine: true } })), { x, y, w, h, fontFace: F, fontSize: f, color: INK, valign: 'top', margin: 0 }); };
  const table = (s, t, x, y, w, h) => { const rows = [t.basliklar || [], ...(t.satirlar || [])].filter(r => r.length).slice(0, 16), n = Math.max(...rows.map(r => r.length)), f = Math.max(10, Math.min(16, Math.floor(h / rows.length * 72 / 2.1))), len = Array.from({ length: n }, (_, i) => Math.min(40, Math.max(6, ...rows.map(r => flat(r[i] ?? '').length)))), sum = len.reduce((a, b) => a + b);
    s.addTable(rows.map((r, y) => len.map((_, i) => ({ text: flat(r[i] ?? ''), options: { bold: !y || total(r), color: y ? INK : on, fill: { color: y ? 'FFFFFF' : C }, align: y && numeric(r[i]) ? 'right' : 'left', valign: 'middle' } }))), { x, y, w, colW: len.map(l => w * l / sum), fontFace: F, fontSize: f, border: { type: 'solid', pt: .75, color: 'D5DBD8' }, margin: [.05, .1, .05, .1] }); };
  const chart = (s, g, x, y, w, h) => { const ty = { sutun: 'bar', cubuk: 'bar', cizgi: 'line', pasta: 'pie' }[g.tur] || 'bar', E = (g.etiketler || []).map(String), ser = (g.seriler || []).map(q => ({ name: q.ad || 'Değer', labels: E, values: (q.degerler || []).map(v => +v || 0) })); if (!E.length || !ser.length) throw new Error('grafik için etiketler ve seriler gerekli');
    const pal = [C, 'E0A81C', '3E7CB1', 'B5533C', '7A6FA0', '5B8C5A', '8A8F8D'], pie = ty === 'pie'; s.addChart(P.charts[ty.toUpperCase()], pie ? ser.slice(0, 1) : ser, { x, y, w, h, chartColors: pal.slice(0, pie ? Math.max(E.length, 1) : ser.length).concat(pie && E.length > 7 ? pal : []), barDir: g.tur === 'cubuk' ? 'bar' : 'col', barGapWidthPct: 60, showLegend: pie || ser.length > 1, legendPos: pie ? 'r' : 'b', legendFontSize: 14, legendFontFace: F, showValue: !pie && ty === 'bar' && E.length * ser.length <= 16, showPercent: pie, dataLabelFontSize: 13, dataLabelColor: pie ? 'FFFFFF' : INK, catAxisLabelFontSize: 13, valAxisLabelFontSize: 12, catAxisLabelFontFace: F, valAxisLabelFontFace: F, valGridLine: { color: 'E3E7E5', size: .75 }, catGridLine: { style: 'none' }, lineSize: 3 }); };
  S.forEach((d, i) => {
    const s = P.addSlide(), t = flat(d.baslik || ''), M = (d.maddeler || []).filter(Boolean), M2 = (d.sag_maddeler || []).filter(Boolean); if (d.notlar) s.addNotes(String(d.notlar));
    if (d.tur === 'kapak' || d.tur === 'bolum') { s.background = { color: C }; s.addText(t, { x: .9, y: 1.7, w: 11, h: 2.6, fontFace: F, fontSize: t.length > 60 ? 38 : t.length > 32 ? 48 : 60, bold: true, color: on, valign: 'bottom', margin: 0 }); if (d.alt_baslik) s.addText(flat(d.alt_baslik), { x: .9, y: 4.55, w: 10.5, h: 1.1, fontFace: F, fontSize: 22, color: on, valign: 'top', margin: 0 }); return; }
    if (d.tur === 'vurgu') { s.background = { color: tint(C, .1) }; s.addText(t, { x: .9, y: 1.2, w: 11.5, h: 3.4, fontFace: F, fontSize: t.length > 90 ? 34 : t.length > 40 ? 44 : 66, bold: true, color: tc, valign: 'bottom', margin: 0 }); const sub = d.alt_baslik || M.join(' '); if (sub) s.addText(flat(sub), { x: .9, y: 4.85, w: 10.5, h: 1.7, fontFace: F, fontSize: 22, color: INK, valign: 'top', margin: 0 }); return; }
    s.background = { color: 'FFFFFF' }; s.addText(t, { x: .7, y: .45, w: 11.9, h: 1.05, fontFace: F, fontSize: t.length > 75 ? 24 : t.length > 48 ? 28 : 34, bold: true, color: tc, valign: 'middle', margin: 0 });
    s.addText(String(i + 1), { x: 12, y: 6.95, w: .7, h: .3, align: 'right', fontFace: F, fontSize: 11, color: MUT, margin: 0 });
    const y = 1.8, h = 4.95, vis = d.grafik?.etiketler ? 'g' : d.tablo?.satirlar?.length ? 't' : '';
    if (vis) { const x = M.length ? 5.4 : .7, w = M.length ? 7.25 : 11.95; if (M.length) list(s, M, .7, y, 4.3, h, 20); vis === 'g' ? chart(s, d.grafik, x, y, w, h) : table(s, d.tablo, x, y, w, h); }
    else if (M2.length) { [[M, d.sol_baslik, .7], [M2, d.sag_baslik, 6.95]].forEach(([m, b, x]) => { if (b) s.addText(flat(b), { x, y, w: 5.7, h: .5, fontFace: F, fontSize: 20, bold: true, color: tc, margin: 0 }); list(s, m, x, b ? y + .65 : y, 5.7, b ? h - .65 : h, 20); }); }
    else if (M.length) list(s, M, .7, y, 11.4, h, M.length < 5 ? 26 : 23);
  });
  return bytes(await P.write({ outputType: 'arraybuffer' }));
}

const text = s => new TextEncoder().encode(s);
const need = o => { if (!String(o.icerik || '').trim()) throw new Error('icerik boş'); return String(o.icerik); };
const F = {
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsx], docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', docx], pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', pptx], pdf: ['application/pdf', pdf],
  csv: ['text/csv', o => { const T = tableOf(o)[0] || blocks(o.icerik).find(b => b.k === 'table'); if (!T) throw new Error('Tablo yok: sayfalar alanını doldur'); return text('\ufeff' + T.rows.map(r => r.map(v => { let s = v instanceof Date ? v.toLocaleDateString('tr-TR', { timeZone: 'UTC' }) : typeof v === 'number' ? String(v).replace('.', ',') : flat(v ?? ''); if (/^[=+@]/.test(s)) s = "'" + s; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\r\n')); }],
  txt: ['text/plain', o => text('\ufeff' + need(o).replace(/\n/g, '\r\n'))], md: ['text/markdown', o => text(need(o))],
  html: ['text/html', o => { const s = need(o); return text(/<html/i.test(s) ? s : `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title(o) || o.ad)}</title><style>body{max-width:760px;margin:40px auto;padding:0 20px;font:17px/1.6 system-ui,sans-serif;color:#1e2422}table{border-collapse:collapse}td,th{border-bottom:1px solid #ccc;padding:7px 14px 7px 0;text-align:left}</style><body>${title(o) ? `<h1>${esc(title(o))}</h1>` : ''}${/<(p|div|h\d|table)\b/i.test(s) ? s : md(s).replace(/<button.*?<\/button>/g, '')}</body></html>`); }],
  json: ['application/json', o => { try { return text(JSON.stringify(JSON.parse(need(o)), null, 2)); } catch { throw new Error('icerik geçerli JSON değil'); } }], xml: ['application/xml', o => { if (new DOMParser().parseFromString(need(o), 'text/xml').querySelector('parsererror')) throw new Error('icerik geçerli XML değil'); return text(o.icerik); }],
  srt: ['application/x-subrip', o => text(need(o))], ics: ['text/calendar', o => { if (!/BEGIN:VCALENDAR/.test(need(o))) throw new Error('icerik VCALENDAR olmalı'); return text(o.icerik.replace(/\r?\n/g, '\r\n')); }]
};
window.IrgatUret = async o => { const t = String(o.tur || '').toLowerCase().replace('.', ''); if (!F[t]) throw new Error('Desteklenmeyen tür: ' + o.tur); const ad = (String(o.ad || title(o) || 'Irgat dosyası').replace(new RegExp(`\\.${t}$`, 'i'), '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80)) || 'Irgat dosyası'; return { name: `${ad}.${t}`, mime: F[t][0], bytes: await F[t][1]({ ...o, ad }) }; };
