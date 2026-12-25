import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
const PC = window.irgat, native = Capacitor.isNativePlatform(), Guncelle = registerPlugin('Guncelle');
const LATEST = 'https://api.github.com/repos/JustBlack48/ekran-cevirmeni/releases/latest';
const num = v => +String(v).split('.').pop() || 0;

export async function version() { return PC ? PC.version() : native ? App.getInfo().then(i => `${i.version}.${i.build}`) : 'deneme'; }

// show(durum, metin, düğme, işlem): güncelleme şeridini çizer. Dönüş: elle denetlemede gösterilecek cümle.
export function updater(show) {
  let last = 0;
  if (PC) PC.onUpdate(u => { if (u.ready) show(`Irgat ${u.version} indi.`, 'Yeniden başlat', () => PC.update()); });
  async function install() {
    show('Yeni sürüm indiriliyor', '');
    const l = await Guncelle.addListener('ilerleme', p => show(`Yeni sürüm indiriliyor: %${p.yuzde}`, ''));
    try { await Guncelle.kur(); show('Açılan pencerede "Güncelle" de.', 'Tekrar aç', install); }
    catch (e) { console.error(e); show(e.code === 'IZIN' ? 'Açılan ekranda Irgat’a izin ver, sonra geri dönüp tekrar dene.' : 'Güncelleme indirilemedi. İnternetini kontrol et.', 'Tekrar dene', install); }
    finally { l.remove(); }
  }
  async function check(force) {
    if (!force && Date.now() - last < 3 * 3600e3) return ''; last = Date.now();
    if (PC) return PC.check();
    if (!native) return '';
    try {
      const r = await fetch(LATEST, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const tag = (await r.json()).tag_name.replace('irgat-', ''), me = await version();
      if (num(tag) <= num(me)) return 'Irgat güncel.';
      show(`Irgat ${tag} hazır. Sohbetlerin silinmez.`, 'Güncelle', install); return 'Yeni sürüm bulundu.';
    } catch (e) { console.error(e); last = 0; return 'Güncelleme denetlenemedi. İnternetini kontrol et.'; }
  }
  check(); setInterval(check, 3600e3); if (native) App.addListener('resume', () => check());
  return check;
}
