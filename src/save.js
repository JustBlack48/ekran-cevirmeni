import { Capacitor, registerPlugin } from '@capacitor/core';
const PC = window.irgat, native = Capacitor.isNativePlatform(), Dosya = registerPlugin('Dosya'); let lib;
const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'uret.js'; s.onload = ok; s.onerror = () => { lib = null; no(new Error('Dosya üretici yüklenemedi')); }; document.head.append(s); });
const b64 = u => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(new Blob([u])); });
// Dosyayı üretip İndirilenler'e kaydeder.
export async function create(o) {
  await load(); const f = await window.IrgatUret(o); let ref;
  if (PC) ref = await PC.save(f.name, f.bytes); else if (native) ref = (await Dosya.kaydet({ ad: f.name, mime: f.mime, veri: await b64(f.bytes) })).uri;
  else { const l = document.createElement('a'); ref = l.href = URL.createObjectURL(new Blob([f.bytes], { type: f.mime })); l.download = f.name; l.click(); }
  return { name: PC ? ref.split(/[\\/]/).pop() : f.name, mime: f.mime, ref };
}
export const open = f => PC ? PC.open(f.ref) : native ? Dosya.ac({ uri: f.ref, mime: f.mime }) : window.open(f.ref);
export const more = f => PC ? PC.reveal(f.ref) : native ? Dosya.paylas({ uri: f.ref, mime: f.mime, ad: f.name }) : 0;
export const moreName = PC ? 'Klasörde göster' : 'Paylaş';
