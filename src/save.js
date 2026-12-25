import { Capacitor, registerPlugin } from '@capacitor/core';
const PC = window.irgat, native = Capacitor.isNativePlatform(), Dosya = registerPlugin('Dosya'); let lib;
const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'uret.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error('Dosya üretici yüklenemedi')); }; document.head.append(s); });
const b64 = u => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(new Blob([u])); });
// Dosyayı üretip İndirilenler'e kaydeder.
export async function create(o) {
  await load(); return store(await window.IrgatUret(o));
}
export async function change(d, ad, ops) {
  await load(); const e = d.name.split('.').pop(), r = await window.IrgatDuzenle(d.name, d.raw, ops), n = String(ad || d.name.slice(0, -e.length - 1) + ' (düzenlendi)').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(new RegExp(`\\.${e}$`, 'i'), '').trim().slice(0, 90) || 'Düzenlenen dosya';
  return { log: r.log, bytes: r.bytes, file: await store({ name: `${n}.${e.toLowerCase()}`, mime: MIME[e.toLowerCase()], bytes: r.bytes }) };
}
const MIME = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
async function store(f) {
  let ref;
  if (PC) ref = await PC.save(f.name, f.bytes); else if (native) ref = (await Dosya.kaydet({ ad: f.name, mime: f.mime, veri: await b64(f.bytes) })).uri;
  else { const l = document.createElement('a'); ref = l.href = URL.createObjectURL(new Blob([f.bytes], { type: f.mime })); l.download = f.name; l.click(); }
  return { name: PC ? ref.split(/[\\/]/).pop() : f.name, mime: f.mime, ref };
}
export const open = f => PC ? PC.open(f.ref) : native ? Dosya.ac({ uri: f.ref, mime: f.mime }) : window.open(f.ref);
export const more = f => PC ? PC.reveal(f.ref) : native ? Dosya.paylas({ uri: f.ref, mime: f.mime, ad: f.name }) : 0;
export const moreName = PC ? 'Klasörde göster' : 'Paylaş';
const clean = n => String(n).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80) || 'Not';
export async function notePdf(ad, P) { await load(); return store({ name: clean(ad) + '.pdf', mime: 'application/pdf', bytes: await window.IrgatNotPdf(ad, P) }); }
export const saveText = (ad, ext, mime, t) => store({ name: `${clean(ad)}.${ext}`, mime, bytes: new TextEncoder().encode(t) });
