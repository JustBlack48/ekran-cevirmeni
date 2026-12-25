// Tabloyu cihazda sorgular. Modele yalnızca önizleme ve sonuç gider.
export const norm = v => String(v ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/\s+/g, ' ').trim();
const empty = v => v == null || String(v).trim() === '';
export const show = v => v == null ? '' : v instanceof Date ? v.toISOString().slice(0, 16).replace('T', ' ').replace(' 00:00', '') : String(v).replace(/[\t\n\r]+/g, ' ');
const letter = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
export function toNum(v) {
  if (typeof v === 'number') return v; if (v instanceof Date) return v.getTime();
  let s = String(v ?? '').replace(/[^\d.,-]/g, ''); if (!/\d/.test(s)) return NaN;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Number(s);
}
export function csv(t) {
  const first = t.split('\n').slice(0, 5).join('\n'), d = [';', '\t', ','].map(c => [first.split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1], rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += c; i++; } else q = false; } else f += c; }
    else if (c === '"' && !f) q = true; else if (c === d) { r.push(f); f = ''; } else if (c === '\n') { r.push(f.replace(/\r$/, '')); rows.push(r); r = []; f = ''; } else f += c; }
  if (f || r.length) { r.push(f); rows.push(r); } return rows;
}
export function sheet(name, data) {
  let w = 0; data.forEach(r => r.forEach((v, i) => { if (!empty(v) && i >= w) w = i + 1; }));
  const rows = data.map(r => Array.from({ length: w }, (_, i) => r[i] ?? null)); while (rows.length && rows.at(-1).every(empty)) rows.pop();
  // Başlık: ilk 15 satırda, en dolu satırın en az %60'ı kadar dolu olan ilk yazı satırı.
  const n = rows.slice(0, 15).map(r => r.filter(v => !empty(v)).length), top = Math.max(0, ...n);
  let head = n.findIndex((c, i) => c && c >= top * .6 && rows[i].every(v => empty(v) || typeof v === 'string' && !/^\d+([.,]\d+)?$/.test(v.trim()))); return { name, rows, head };
}
function cols(s, head) {
  const seen = {}; return (s.rows[0] || []).map((_, i) => { let c = head >= 0 && !empty(s.rows[head][i]) ? show(s.rows[head][i]).trim() : `Sütun ${letter(i)}`; seen[c] = (seen[c] || 0) + 1; return seen[c] > 1 ? `${c} (${letter(i)})` : c; });
}
const body = (s, head) => s.rows.map((r, i) => ({ r, no: i + 1 })).slice(head + 1).filter(x => !x.r.every(empty));

export function preview(doc) {
  const full = doc.sheets.reduce((a, s) => a + s.rows.reduce((b, r) => b + r.map(show).join('\t').length + 1, 0), 0) < 6000;
  return doc.sheets.map(s => {
    const c = cols(s, s.head), b = body(s, s.head);
    const info = c.map((k, i) => { const v = b.map(x => x.r[i]).filter(x => !empty(x)); return `${letter(i)}: ${k} (${v.length} dolu, ${new Set(v.map(norm)).size} farklı)`; });
    return `## Sayfa "${s.name}": ${b.length} dolu satır. Başlık satırı: ${s.head < 0 ? 'yok' : s.head + 1}\nSütunlar: ${info.join('; ')}\n${full ? 'Tüm satırlar' : 'Yalnızca ilk satırlar (önizleme)'}:\n${s.rows.slice(0, full ? 1e6 : Math.max(s.head, 0) + 6).map((r, i) => `${i + 1}\t${r.map(show).join('\t')}`).join('\n')}`;
  }).join('\n\n');
}

export function query(doc, a) {
  const s = a.sayfa ? doc.sheets.find(x => norm(x.name) === norm(a.sayfa)) : doc.sheets.find(x => x.rows.length); if (!s) return { hata: 'Sayfa yok. Sayfalar: ' + doc.sheets.map(x => x.name).join(', ') };
  const hr = parseInt(a.baslik_satiri), head = Number.isFinite(hr) ? Math.min(hr, s.rows.length) - 1 : s.head, C = cols(s, head);
  const find = n => { let i = C.findIndex(c => norm(c) === norm(n)); if (i < 0) i = C.findIndex((_, j) => letter(j) === String(n).trim().toUpperCase()); if (i < 0) i = C.findIndex(c => norm(c).includes(norm(n))); if (i < 0) throw new Error(`"${n}" sütunu yok. Sütunlar: ${C.join(', ')}`); return i; };
  try {
    const all = body(s, head), F = (a.filtreler || []).map(f => {
      const any = !f.sutun || f.sutun === '*', i = any ? -1 : find(f.sutun), vals = String(f.deger ?? '').split('|').map(norm).filter(Boolean), op = f.islem || 'icerir', num = toNum(f.deger);
      if (!['icerir', 'icermez', 'esit', 'bos', 'dolu', 'buyuk', 'kucuk'].includes(op)) throw new Error('Bilinmeyen işlem: ' + op);
      if (!['bos', 'dolu'].includes(op) && !vals.length) throw new Error('Filtre değeri boş');
      const dt = /^\d{4}-\d\d-\d\d/.test(f.deger || '') ? Date.parse(f.deger) : NaN;
      const one = v => { const t = norm(show(v)); switch (op) { case 'icerir': case 'icermez': return vals.some(x => t.includes(x)); case 'esit': return vals.some(x => t === x || (typeof v === 'number' && v === toNum(x))); case 'bos': return empty(v); case 'dolu': return !empty(v); case 'buyuk': return toNum(v) > (v instanceof Date ? dt : num); default: return toNum(v) < (v instanceof Date ? dt : num); } };
      return r => { const m = any ? (op === 'bos' ? r.every(one) : r.some(one)) : one(r[i]); return op === 'icermez' ? !m : m; };
    });
    const or = norm(a.baglac) === 'veya', hit = all.filter(x => !F.length || (or ? F.some(f => f(x.r)) : F.every(f => f(x.r))));
    const out = { sayfa: s.name, toplam_satir: all.length, eslesen_satir: hit.length };
    const calc = (rows, k, i) => { if (!k || k === 'say') return rows.length; const v = rows.map(x => x.r[i]).filter(x => !empty(x)); if (k === 'farkli') return new Set(v.map(norm)).size; const n = v.map(toNum).filter(Number.isFinite); if (!n.length) return null; const t = n.reduce((p, q) => p + q, 0); return +(k === 'topla' ? t : k === 'ortalama' ? t / n.length : k === 'enbuyuk' ? n.reduce((p, q) => Math.max(p, q)) : n.reduce((p, q) => Math.min(p, q))).toFixed(4); };
    const k = a.hesap || 'say'; if (!['say', 'farkli', 'topla', 'ortalama', 'enbuyuk', 'enkucuk'].includes(k)) throw new Error('Bilinmeyen hesap: ' + k); if (k !== 'say' && !a.hesap_sutunu) throw new Error('hesap_sutunu gerekli'); const ki = a.hesap_sutunu ? find(a.hesap_sutunu) : -1; if (k !== 'say') out[k] = calc(hit, k, ki);
    let table = [C, ...hit.map(x => x.r)];
    if (a.grupla) { const g = new Map(), i = find(a.grupla); hit.forEach(x => { const n = norm(show(x.r[i])); if (!g.has(n)) g.set(n, { ad: show(x.r[i]).trim() || '(boş)', x: [] }); g.get(n).x.push(x); });
      const L = [...g.values()].map(v => [v.ad, calc(v.x, k, ki)]).sort((p, q) => q[1] - p[1]); out.grup_sayisi = L.length; out.gruplar = L.slice(0, 150); if (L.length > 150) out.not = 'İlk 150 grup gösterildi'; table = [[C[i], k], ...L]; }
    else if (parseInt(a.goster) > 0) { let R = hit; if (a.sirala) { const i = find(a.sirala), num = hit.every(x => empty(x.r[i]) || Number.isFinite(toNum(x.r[i]))); R = [...hit].sort((p, q) => num ? (toNum(p.r[i]) || 0) - (toNum(q.r[i]) || 0) : show(p.r[i]).localeCompare(show(q.r[i]), 'tr')); if (norm(a.yon) === 'azalan') R.reverse(); table = [C, ...R.map(x => x.r)]; }
      const st = Math.max(0, parseInt(a.atla) || 0), n = Math.min(100, parseInt(a.goster)); out.sutunlar = C; out.satirlar = R.slice(st, st + n).map(x => [x.no, ...x.r.map(show)]); out.gosterilen = `${st + 1}-${st + out.satirlar.length} / ${R.length} (ilk değer Excel satır numarası)`; }
    return { ...out, _table: table };
  } catch (e) { return { hata: e.message }; }
}
