import { getStroke } from 'perfect-freehand';
import { TONES, size, lines, lineGap } from './kagit.js';
// Kalemler: [ad, varsayılan kalınlık, varsayılan renk, saydamlık, ayar]
export const PENS = {
  dolma: ['Dolma kalem', 5, '#1c1f22', 1, { thinning: .72, smoothing: .55, streamline: .42 }],
  tukenmez: ['Tükenmez', 2.6, '#1d3a8a', 1, { thinning: .12, smoothing: .5, streamline: .38 }],
  kursun: ['Kurşun kalem', 3, '#4a4f55', .72, { thinning: .45, smoothing: .35, streamline: .3 }],
  keceli: ['Keçeli', 9, '#d23b35', 1, { thinning: 0, smoothing: .6, streamline: .45 }],
  fosforlu: ['Fosforlu', 24, '#f2b81f', .38, { thinning: 0, smoothing: .6, streamline: .5 }]
};
const r1 = v => Math.round(v * 10) / 10, cache = new WeakMap();
export const ink = (c, p) => p.ton === 'koyu' && c === '#1c1f22' ? '#f1f4f2' : p.ton !== 'koyu' && c === '#f1f4f2' ? '#1c1f22' : c;
export function strokePath(s) {
  let d = cache.get(s); if (d) return d;
  const pts = []; for (let i = 0; i < s.p.length; i += 3) pts.push([s.p[i], s.p[i + 1], s.p[i + 2]]);
  const o = getStroke(pts, { size: s.w, ...(PENS[s.k] || PENS.tukenmez)[4], simulatePressure: !s.r, last: true, start: { cap: true }, end: { cap: true } });
  if (!o.length) { d = ''; } else { d = `M${r1(o[0][0])} ${r1(o[0][1])}Q`; for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; d += `${r1(a[0])} ${r1(a[1])} ${r1((a[0] + b[0]) / 2)} ${r1((a[1] + b[1]) / 2)} `; } d += 'Z'; }
  if (!s.live) cache.set(s, d); return d;
}
export function shapePath(s) {
  const { x, y, w, h } = s; switch (s.k) {
    case 'dikdortgen': return `M${r1(x)} ${r1(y)}H${r1(x + w)}V${r1(y + h)}H${r1(x)}Z`;
    case 'daire': { const a = Math.abs(w / 2), b = Math.abs(h / 2), cx = x + w / 2, cy = y + h / 2; return `M${r1(cx - a)} ${r1(cy)}A${r1(a)} ${r1(b)} 0 1 0 ${r1(cx + a)} ${r1(cy)}A${r1(a)} ${r1(b)} 0 1 0 ${r1(cx - a)} ${r1(cy)}Z`; }
    case 'ucgen': return `M${r1(x + w / 2)} ${r1(y)}L${r1(x + w)} ${r1(y + h)}L${r1(x)} ${r1(y + h)}Z`;
    case 'ok': { const L = Math.hypot(w, h) || 1, u = w / L, v = h / L, k = Math.min(L * .4, 10 + s.w * 3), ex = x + w, ey = y + h; return `M${r1(x)} ${r1(y)}L${r1(ex)} ${r1(ey)}M${r1(ex - k * u + k * .55 * v)} ${r1(ey - k * v - k * .55 * u)}L${r1(ex)} ${r1(ey)}L${r1(ex - k * u - k * .55 * v)} ${r1(ey - k * v + k * .55 * u)}`; }
    default: return `M${r1(x)} ${r1(y)}L${r1(x + w)} ${r1(y + h)}`;
  }
}
const mc = document.createElement('canvas').getContext('2d');
export const font = (s, b) => `${b ? 500 : 400} ${s}px Not, Roboto, sans-serif`;
export const lh = (it, p) => { const g = lineGap(p); return g ? g * Math.max(1, Math.ceil(it.s * 1.12 / g)) : Math.round(it.s * 1.45); };
export function wrap(t, w, s, b) {
  mc.font = font(s, b); const out = [];
  for (const para of t.split('\n')) { let l = ''; for (const wd of para.split(/(?<=\s)/)) { if (mc.measureText((l + wd).trimEnd()).width <= w) { l += wd; continue; } if (l) { out.push(l); l = ''; } let x = wd; while (mc.measureText(x.trimEnd()).width > w && x.length > 1) { let n = x.length - 1; while (n > 1 && mc.measureText(x.slice(0, n)).width > w) n--; out.push(x.slice(0, n)); x = x.slice(n); } l = x; } out.push(l); }
  return out;
}
// Yazı ve yapılacaklar listesinin satırları: {t,x,y(taban çizgisi)} ve kutular
export function layout(it, p) {
  const H = lh(it, p), base = (H - it.s * 1.172) / 2 + it.s * .927;
  if (it.t === 'y') { const L = wrap(it.d, it.w, it.s, it.b); return { H, h: L.length * H, L: L.map((t, i) => ({ t, x: it.x, y: it.y + i * H + base })), B: [] }; }
  let y = it.y; const L = [], B = [], ind = it.s * 1.7; it.L.forEach((r, i) => { const w = wrap(r.d, it.w - ind, it.s, it.b), k = it.s * 1.02; B.push({ i, x: it.x, y: y + base - it.s * .36 - k / 2, k, on: r.v, y0: y, h: w.length * H }); w.forEach((t, j) => L.push({ t, x: it.x + ind, y: y + j * H + base, off: r.v })); y += w.length * H; }); return { H, h: y - it.y, L, B };
}
export function box(it, p) { // sınır kutusu [x1,y1,x2,y2]
  if (it.t === 'k') { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < it.p.length; i += 3) { a = Math.min(a, it.p[i]); c = Math.max(c, it.p[i]); b = Math.min(b, it.p[i + 1]); d = Math.max(d, it.p[i + 1]); } const m = it.w / 2; return [a - m, b - m, c + m, d + m]; }
  if (it.t === 'y' || it.t === 'l') return [it.x, it.y, it.x + it.w, it.y + layout(it, p).h];
  const m = it.t === 's' ? it.w2 / 2 : 0; return [Math.min(it.x, it.x + it.w) - m, Math.min(it.y, it.y + it.h) - m, Math.max(it.x, it.x + it.w) + m, Math.max(it.y, it.y + it.h) + m];
}
export const order = items => { const a = [], b = [], c = []; for (const i of items) (i.t === 'g' ? a : i.t === 'k' && i.k === 'fosforlu' ? b : c).push(i); return [a, b, c]; };
export function drawItem(x, it, p, img) {
  if (it.t === 'g') { const m = img(it.id); if (m) x.drawImage(m, it.x, it.y, it.w, it.h); else { x.fillStyle = '#8884'; x.fillRect(it.x, it.y, it.w, it.h); } return; }
  const c = ink(it.c, p); x.fillStyle = x.strokeStyle = c;
  if (it.t === 'k') { const hi = it.k === 'fosforlu'; x.globalAlpha = (PENS[it.k] || PENS.tukenmez)[3]; if (hi) x.globalCompositeOperation = p.ton === 'koyu' ? 'screen' : 'multiply'; x.fill(new Path2D(strokePath(it))); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; return; }
  if (it.t === 's') { const P = new Path2D(shapePath(it)); if (it.dolu && !['cizgi', 'ok'].includes(it.k)) { x.globalAlpha = .18; x.fill(P); x.globalAlpha = 1; } x.lineWidth = it.w2; x.lineJoin = x.lineCap = 'round'; x.stroke(P); return; }
  const o = layout(it, p); x.font = font(it.s, it.b); x.textBaseline = 'alphabetic';
  for (const l of o.L) { x.globalAlpha = l.off ? .5 : 1; x.fillText(l.t, l.x, l.y); if (l.off && l.t.trim()) { x.lineWidth = 1.2; x.beginPath(); x.moveTo(l.x, l.y - it.s * .3); x.lineTo(l.x + x.measureText(l.t.trimEnd()).width, l.y - it.s * .3); x.stroke(); } } x.globalAlpha = 1;
  for (const b of o.B) { x.lineWidth = 1.6; x.lineJoin = x.lineCap = 'round'; x.beginPath(); x.roundRect(b.x, b.y, b.k, b.k, b.k * .22); if (b.on) { x.fill(); x.strokeStyle = TONES[p.ton]?.[0] || '#fff'; x.lineWidth = b.k * .13; x.beginPath(); x.moveTo(b.x + b.k * .24, b.y + b.k * .53); x.lineTo(b.x + b.k * .43, b.y + b.k * .71); x.lineTo(b.x + b.k * .77, b.y + b.k * .3); x.stroke(); x.strokeStyle = c; } else x.stroke(); }
}
export function drawPaper(x, p, f = 1) {
  const [W, H] = size(p); x.fillStyle = (TONES[p.ton] || TONES.beyaz)[0]; x.fillRect(0, 0, W, H);
  for (const o of lines(p)) { if (o.d) { x.fillStyle = o.c; x.beginPath(); x.arc(o.d[0], o.d[1], o.d[2] * f, 0, 7); x.fill(); } else if (o.t) { x.fillStyle = o.c; x.font = font(o.s, o.b); x.fillText(o.t, o.x, o.y); } else { x.strokeStyle = o.c; x.lineWidth = o.w * f; x.beginPath(); if (o.l) { x.moveTo(o.l[0], o.l[1]); x.lineTo(o.l[2], o.l[3]); x.stroke(); } else x.strokeRect(...o.r); } }
}
export function drawPage(cv, p, k, img, skip) { const [W, H] = size(p); cv.width = Math.round(W * k); cv.height = Math.round(H * k); const x = cv.getContext('2d'); x.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); drawPaper(x, p); order(p.items).forEach(g => g.forEach(i => { if (!skip?.has(i)) drawItem(x, i, p, img); })); }

/* ---------- PDF: aynı sayfanın vektör hali ---------- */
const col = c => c.length === 9 ? [c.slice(0, 7), parseInt(c.slice(7), 16) / 255] : [c, 1];
export function toPdf(p, src) {
  const [W, H] = size(p), texts = [], head = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`; let a = `${head}<rect width="${W}" height="${H}" fill="${(TONES[p.ton] || TONES.beyaz)[0]}"/>`, b = head;
  for (const o of lines(p)) { if (o.t) { texts.push({ t: o.t, x: o.x, y: o.y, s: o.s, c: o.c, b: o.b }); continue; } const [c, op] = col(o.c); a += o.d ? `<circle cx="${o.d[0]}" cy="${o.d[1]}" r="${o.d[2]}" fill="${c}" fill-opacity="${op.toFixed(2)}"/>` : o.l ? `<path d="M${o.l[0]} ${o.l[1]}L${o.l[2]} ${o.l[3]}" stroke="${c}" stroke-width="${o.w}"/>` : `<rect x="${o.r[0]}" y="${o.r[1]}" width="${o.r[2]}" height="${o.r[3]}" fill="none" stroke="${c}" stroke-width="${o.w}"/>`; }
  const [G, hi, rest] = order(p.items);
  for (const it of [...hi, ...rest]) { const c = ink(it.c, p);
    if (it.t === 'k') { const d = strokePath(it); if (d) b += `<path d="${d}" fill="${c}" fill-opacity="${(PENS[it.k] || PENS.tukenmez)[3]}"/>`; }
    else if (it.t === 's') b += `<path d="${shapePath(it)}" fill="${it.dolu && !['cizgi', 'ok'].includes(it.k) ? c : 'none'}" fill-opacity=".18" stroke="${c}" stroke-width="${it.w2}" stroke-linejoin="round" stroke-linecap="round"/>`;
    else { const o = layout(it, p); mc.font = font(it.s, it.b); for (const l of o.L) { if (!l.t.trim()) continue; texts.push({ t: l.t.trimEnd(), x: l.x, y: l.y, s: it.s, c, b: it.b, o: l.off ? .5 : 1 }); if (l.off) b += `<path d="M${r1(l.x)} ${r1(l.y - it.s * .3)}H${r1(l.x + mc.measureText(l.t.trimEnd()).width)}" stroke="${c}" stroke-opacity=".5" stroke-width="1.2"/>`; }
      for (const q of o.B) { b += `<rect x="${r1(q.x)}" y="${r1(q.y)}" width="${r1(q.k)}" height="${r1(q.k)}" rx="${r1(q.k * .22)}" fill="${q.on ? c : 'none'}" stroke="${c}" stroke-width="1.6"/>`; if (q.on) b += `<path d="M${r1(q.x + q.k * .24)} ${r1(q.y + q.k * .53)}L${r1(q.x + q.k * .43)} ${r1(q.y + q.k * .71)}L${r1(q.x + q.k * .77)} ${r1(q.y + q.k * .3)}" fill="none" stroke="${(TONES[p.ton] || TONES.beyaz)[0]}" stroke-width="${r1(q.k * .13)}" stroke-linecap="round" stroke-linejoin="round"/>`; } } }
  return { W, H, a: a + '</svg>', b: b + '</svg>', texts, imgs: G.map(i => ({ url: src(i.id), x: i.x, y: i.y, w: i.w, h: i.h })).filter(i => i.url) };
}
