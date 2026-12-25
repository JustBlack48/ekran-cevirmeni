// Var olan Excel, Word ve PowerPoint dosyasını biçimini koruyarak düzenler. Asıl dosyaya dokunmaz.
import ExcelJS from 'exceljs/dist/exceljs.min.js';
import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { cell } from './cells.js';
import { norm } from './table.js';
import { cleanXlsx } from './temiz.js';
export const toExcel = v => { const c = cell(v); return !c ? null : c.formula ? { formula: c.formula } : c.value; };
const cp = o => o == null ? o : JSON.parse(JSON.stringify(o));

async function xlsx(raw, ops) {
  const names = Object.keys(unzipSync(raw, { filter: f => /^xl\/(charts\/chart|pivotTables\/)/.test(f.name) })); if (names.length) throw new Error('Bu Excel dosyasında grafik veya özet tablo var. Düzenlersem kaybolur, o yüzden yapmadım. Kullanıcıya grafiksiz bir kopya eklemesini öner.');
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(raw); const log = []; let formulas = false; wb.eachSheet(s => s.eachRow(r => r.eachCell(c => { if (c.formula) formulas = true; })));
  for (const o of ops) {
    const s = o.sayfa ? wb.worksheets.find(w => norm(w.name) === norm(o.sayfa)) : wb.worksheets[0]; if (!s) throw new Error('Sayfa yok: ' + o.sayfa);
    if (o.islem === 'hucre_yaz') { if (!/^[A-Z]{1,3}[1-9]\d{0,6}$/i.test(o.hucre || '')) throw new Error('Hücre adresi geçersiz: ' + o.hucre); const c = s.getCell(o.hucre.toUpperCase()), k = cell(o.deger); c.value = toExcel(o.deger); if (k?.format && c.numFmt == null) c.numFmt = k.format; log.push(`${o.hucre} yazıldı`); }
    else if (o.islem === 'satir_ekle') { let last = s.rowCount; while (last > 1 && !s.getRow(last).hasValues) last--; const p = s.getRow(last), r = s.getRow(last + 1), n = Math.max(o.degerler?.length || 0, s.columnCount); r.height = p.height; for (let i = 1; i <= n; i++) { const c = r.getCell(i); c.style = cp(p.getCell(i).style) || {}; c.value = toExcel(o.degerler?.[i - 1]); } log.push(`${last + 1}. satır eklendi`); }
    else if (o.islem === 'satir_sil') { const n = parseInt(o.satir); if (!(n >= 1 && n <= s.rowCount)) throw new Error('Satır yok: ' + o.satir); if (formulas) throw new Error('Dosyada formül var. Satır silersem formüller kayar, o yüzden silmedim. hucre_yaz ile içini boşaltabilirsin.'); s.spliceRows(n, 1); log.push(`${n}. satır silindi`); }
    else if (o.islem === 'bul_degistir') { if (!o.eski) throw new Error('eski boş'); let k = 0; (o.sayfa ? [s] : wb.worksheets).forEach(w => w.eachRow(r => r.eachCell(c => { if (typeof c.value === 'string' && c.value.includes(o.eski)) { c.value = c.value.split(o.eski).join(o.yeni ?? ''); k++; } else if (typeof c.value === 'number' && String(c.value) === String(o.eski).replace(',', '.')) { c.value = toExcel(o.yeni); k++; } }))); log.push(`"${o.eski}" ${k} hücrede değişti`); }
    else throw new Error('Excel için bilinmeyen işlem: ' + o.islem);
  }
  wb.calcProperties.fullCalcOnLoad = true; return { bytes: cleanXlsx(new Uint8Array(await wb.xlsx.writeBuffer())), log };
}
function para(p, T, a, b) { // yazı parçalara bölünmüş olsa da bulur
  const t = [...p.getElementsByTagName(T)]; let k = 0, from = 0;
  for (;;) { const all = t.map(n => n.textContent), i = all.join('').indexOf(a, from); if (i < 0) return k; let pos = 0, put = false; t.forEach((n, j) => { const L = all[j].length, s = Math.max(i, pos), e = Math.min(i + a.length, pos + L); if (e > s) { n.textContent = all[j].slice(0, s - pos) + (put ? '' : b) + all[j].slice(e - pos); put = true; if (T === 'w:t') n.setAttribute('xml:space', 'preserve'); } pos += L; }); k++; from = i + b.length; }
}
function xml(raw, ops, re, P, T, main) {
  const z = unzipSync(raw), log = [], files = Object.keys(z).filter(k => re.test(k)), D = files.map(k => [k, new DOMParser().parseFromString(strFromU8(z[k]), 'text/xml')]);
  for (const o of ops) {
    if (o.islem === 'bul_degistir') { if (!o.eski) throw new Error('eski boş'); let k = 0; D.forEach(([, d]) => [...d.getElementsByTagName(P)].forEach(p => { if (!p.getElementsByTagName(P).length) k += para(p, T, o.eski, o.yeni ?? ''); })); log.push(`"${o.eski}" ${k} yerde değişti`); }
    else if (o.islem === 'sona_ekle' && main) { const d = D.find(([k]) => k === main)[1], b = d.getElementsByTagName('w:body')[0], W = b.namespaceURI, sect = [...b.children].filter(c => c.nodeName === 'w:sectPr').at(-1) || null, last = [...b.children].filter(c => c.nodeName === 'w:p' && c.getElementsByTagName('w:t').length).at(-1); String(o.deger || '').split('\n').filter(x => x.trim()).forEach(line => { const p = d.createElementNS(W, 'w:p'), r = d.createElementNS(W, 'w:r'), t = d.createElementNS(W, 'w:t'); const src = last && [...last.children].find(c => c.nodeName === 'w:r'), rp = src && [...src.children].find(c => c.nodeName === 'w:rPr'); if (rp) r.append(rp.cloneNode(true)); t.setAttribute('xml:space', 'preserve'); t.textContent = line; r.append(t); p.append(r); b.insertBefore(p, sect); }); log.push('Sona metin eklendi'); }
    else throw new Error('Bu dosya türü için bilinmeyen işlem: ' + o.islem);
  }
  D.forEach(([k, d]) => { const s = new XMLSerializer().serializeToString(d); z[k] = strToU8(s.startsWith('<?xml') ? s : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + s); }); return { bytes: zipSync(z, { level: 6 }), log };
}
export async function edit(name, raw, ops) {
  const e = name.split('.').pop().toLowerCase(); if (!ops?.length) throw new Error('islemler boş');
  if (e === 'xlsx') return xlsx(raw, ops);
  if (e === 'docx') return xml(raw, ops, /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/, 'w:p', 'w:t', 'word/document.xml');
  if (e === 'pptx') return xml(raw, ops, /^ppt\/(slides|notesSlides)\/[^/]+\.xml$/, 'a:p', 'a:t');
  throw new Error('Yalnızca .xlsx, .docx ve .pptx düzenlenebilir');
}
