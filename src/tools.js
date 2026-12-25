import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { query, norm } from './table.js';
import { parts, part } from './files.js';
const PC = window.irgat, native = Capacitor.isNativePlatform(), q = encodeURIComponent;

async function get(url) {
  const late = new Promise((_, no) => setTimeout(() => no(new Error('süre doldu')), 9000));
  const run = async () => {
    if (PC) return PC.get(url);
    if (native) { const r = await CapacitorHttp.get({ url, responseType: 'text', connectTimeout: 8000, readTimeout: 8000 }); if (r.status !== 200) throw new Error('HTTP ' + r.status); return typeof r.data === 'string' ? r.data : JSON.stringify(r.data); }
    const r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text();
  };
  return Promise.race([run(), late]);
}
const json = async u => JSON.parse(await get(u));
const SKY = { 0: 'açık', 1: 'çoğunlukla açık', 2: 'parçalı bulutlu', 3: 'kapalı', 45: 'sisli', 48: 'kırağılı sis', 51: 'hafif çisenti', 53: 'çisenti', 55: 'yoğun çisenti', 56: 'donan çisenti', 57: 'donan çisenti', 61: 'hafif yağmur', 63: 'yağmur', 65: 'kuvvetli yağmur', 66: 'donan yağmur', 67: 'donan yağmur', 71: 'hafif kar', 73: 'kar', 75: 'yoğun kar', 77: 'kar taneleri', 80: 'hafif sağanak', 81: 'sağanak', 82: 'şiddetli sağanak', 85: 'kar sağanağı', 86: 'yoğun kar sağanağı', 95: 'gök gürültülü fırtına', 96: 'dolulu fırtına', 99: 'dolulu fırtına' };

const S = (d, e) => ({ type: 'STRING', description: d, ...(e ? { enum: e } : {}) });
const pickDoc = (files, name, k) => { const L = files.filter(f => f[k]); return (name && L.find(f => norm(f.name).includes(norm(name)))) || L.at(-1); };
const T = {
  tablo_sorgula: {
    say: 'Dosyanın tamamını tarıyorum', desc: 'Kullanıcının eklediği Excel/CSV dosyasının BÜTÜN satırlarını cihazda tarar: süzer, kesin sayar, toplar, gruplar, satır listeler. Türkçe harf ve büyük/küçük harf farkı önemsizdir.',
    args: { dosya: S('Dosya adı. Boşsa son eklenen.'), sayfa: S('Sayfa adı. Boşsa ilk dolu sayfa.'), baslik_satiri: S('Başlık yanlış algılandıysa Excel satır numarası, başlık yoksa 0'),
      filtreler: { type: 'ARRAY', description: 'Boş bırakılırsa bütün satırlar', items: { type: 'OBJECT', properties: { sutun: S('Sütun adı ya da harfi. Tüm sütunlarda aramak için *'), islem: S('Karşılaştırma', ['icerir', 'icermez', 'esit', 'bos', 'dolu', 'buyuk', 'kucuk']), deger: S('Aranan değer. Seçenekler | ile ayrılır, ör. istanbul|ist.') }, required: ['sutun', 'islem'] } },
      baglac: S('Filtreler arası bağ', ['ve', 'veya']), hesap: S('Yapılacak hesap', ['say', 'farkli', 'topla', 'ortalama', 'enbuyuk', 'enkucuk']), hesap_sutunu: S('Hesabın sütunu'), grupla: S('Her değer için ayrı sonuç isteniyorsa sütun'), sirala: S('Sıralama sütunu'), yon: S('Sıralama yönü', ['artan', 'azalan']), goster: S('Gösterilecek satır sayısı, en fazla 100. Yalnızca sayı isteniyorsa 0.'), atla: S('Baştan atlanacak satır sayısı') }, need: [],
    run(a, { files }) { const d = pickDoc(files, a.dosya, 'sheets'); if (!d) return { data: { hata: 'Sohbette açık tablo yok. Kullanıcıdan dosyayı yeniden eklemesini iste.' } }; const { _table, ...data } = query(d, a); return { data: { dosya: d.name, ...data }, table: _table }; }
  },
  dosya_parcasi: { say: 'Dosyanın devamını okuyorum', desc: 'Uzun metin/Word dosyasının istenen parçasını verir.', args: { dosya: S('Dosya adı'), parca: S('Parça numarası, 1 ile başlar') }, need: ['parca'],
    run(a, { files }) { const d = pickDoc(files, a.dosya, 'text'), n = parseInt(a.parca); if (!d) return { data: { hata: 'Dosya yok' } }; return { data: n >= 1 && n <= parts(d) ? { parca: n, toplam: parts(d), metin: part(d, n) } : { hata: `Parça 1-${parts(d)} arası olmalı` } }; } },
  dosyada_ara: { say: 'Dosyada arıyorum', desc: 'Uzun metin/Word dosyasının tamamında bir ifadeyi arar.', args: { dosya: S('Dosya adı'), ifade: S('Aranan ifade') }, need: ['ifade'],
    run(a, { files }) { const d = pickDoc(files, a.dosya, 'text'); if (!d) return { data: { hata: 'Dosya yok' } }; const L = d.text.split('\n'), h = L.map((l, i) => norm(l).includes(norm(a.ifade)) ? i : -1).filter(i => i >= 0); return { data: { eslesen_satir: h.length, ornekler: h.slice(0, 40).map(i => L.slice(Math.max(0, i - 1), i + 2).join(' ').slice(0, 600)) } }; } },
  hava_durumu: {
    say: 'Hava durumuna bakıyorum', desc: 'Bir yerin şu anki hava durumunu ve 7 günlük tahminini verir.', args: { yer: 'Yalnızca şehir veya ilçe adı, ör. İstanbul' }, need: ['yer'],
    async run({ yer }) {
      const g = (await json(`https://geocoding-api.open-meteo.com/v1/search?name=${q(yer)}&count=1&language=tr`)).results?.[0]; if (!g) return { data: { hata: 'Yer bulunamadı' } };
      const d = await json(`https://api.open-meteo.com/v1/forecast?latitude=${g.latitude}&longitude=${g.longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=7`);
      const c = d.current, y = d.daily;
      return { src: ['Open-Meteo', 'https://open-meteo.com/'], data: { yer: [g.name, g.admin1, g.country].filter(Boolean).join(', '), simdi: { saat: c.time, durum: SKY[c.weather_code], sicaklik_C: c.temperature_2m, hissedilen_C: c.apparent_temperature, nem_yuzde: c.relative_humidity_2m, ruzgar_kmsa: c.wind_speed_10m },
        gunler: y.time.map((t, i) => ({ tarih: t, durum: SKY[y.weather_code[i]], en_yuksek_C: y.temperature_2m_max[i], en_dusuk_C: y.temperature_2m_min[i], yagis_ihtimali_yuzde: y.precipitation_probability_max[i], ruzgar_kmsa: y.wind_speed_10m_max[i] })) } };
    }
  },
  haberler: {
    say: 'Haberlere bakıyorum', desc: 'Güncel haber başlıklarını getirir: gündem, spor, maç sonucu, ekonomi, bir kişi veya olay. Yalnızca başlık, kaynak ve tarih verir.', args: { konu: 'Aranacak konu. Genel gündem için boş bırak.' }, need: [],
    async run({ konu = '' }) {
      const L = 'hl=tr&gl=TR&ceid=TR:tr', x = new DOMParser().parseFromString(await get(konu ? `https://news.google.com/rss/search?q=${q(konu)}&${L}` : `https://news.google.com/rss?${L}`), 'text/xml');
      const t = (n, k) => n.getElementsByTagName(k)[0]?.textContent || '';
      const items = [...x.getElementsByTagName('item')].map(n => ({ baslik: t(n, 'title'), kaynak: t(n, 'source'), at: +new Date(t(n, 'pubDate')) })).sort((a, b) => konu ? b.at - a.at : 0).slice(0, 15);
      return { src: ['Google Haberler', konu ? `https://news.google.com/search?q=${q(konu)}&${L}` : `https://news.google.com/?${L}`], data: { haberler: items.map(({ at, ...i }) => ({ ...i, tarih: at ? new Date(at).toLocaleString('tr-TR') : '' })) } };
    }
  },
  doviz_kuru: {
    say: 'Kurlara bakıyorum', desc: 'İki para birimi arasındaki günlük referans kuru verir. Altın, hisse ve kripto yok.', args: { kaynak: 'Üç harfli kod, ör. USD', hedef: 'Üç harfli kod, ör. TRY' }, need: ['kaynak', 'hedef'],
    async run({ kaynak, hedef }) {
      const d = await json(`https://open.er-api.com/v6/latest/${q(kaynak.toUpperCase())}`), r = d.rates?.[hedef.toUpperCase()]; if (!r) return { data: { hata: 'Kur bulunamadı' } };
      return { src: ['ExchangeRate-API', 'https://www.exchangerate-api.com'], data: { bir: kaynak.toUpperCase(), karsiligi: r, birim: hedef.toUpperCase(), guncellendi: d.time_last_update_utc, not: 'Günlük referans kur; banka ve döviz bürosu fiyatı farklıdır.' } };
    }
  },
  vikipedi: {
    say: 'Vikipedi’ye bakıyorum', desc: 'Kişi, yer, kavram veya olay hakkında Türkçe Vikipedi özetini getirir.', args: { konu: 'Aranacak konu' }, need: ['konu'],
    async run({ konu }) {
      const d = await json(`https://tr.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${q(konu)}&gsrlimit=3&prop=extracts%7Cinfo&exintro=1&explaintext=1&exlimit=3&inprop=url`);
      const p = Object.values(d.query?.pages || {}).sort((a, b) => a.index - b.index); if (!p.length) return { data: { hata: 'Sonuç yok' } };
      return { src: ['Vikipedi', p[0].fullurl], data: { sonuclar: p.map(x => ({ baslik: x.title, ozet: (x.extract || '').slice(0, 2500) })) } };
    }
  },
  link_oku: {
    say: 'Sayfayı okuyorum', desc: 'Kullanıcının mesajında yazdığı bir web adresini okur. Yalnızca kullanıcının kendi yazdığı adresler okunabilir.', args: { adres: 'Kullanıcının yazdığı tam adres' }, need: ['adres'],
    async run({ adres }, { said }) {
      const url = adres.replace(/^http:/, 'https:').replace(/^(?!https:)/, 'https://'), bare = adres.replace(/^https?:\/\//, '').replace(/\/$/, '');
      if (!bare.includes('.') || !said.includes(bare)) return { data: { hata: 'Bu adresi kullanıcı yazmadı, okunamaz.' } };
      const x = new DOMParser().parseFromString(await get(url), 'text/html'); x.querySelectorAll('script,style,noscript,svg,nav,footer,header,form').forEach(n => n.remove());
      const text = (x.querySelector('article,main') || x.body).textContent.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
      return { src: [new URL(url).hostname, url], data: text ? { baslik: x.title, metin: text.slice(0, 30000) } : { hata: 'Sayfada okunacak yazı yok' } };
    }
  }
};

export const declarations = [{ functionDeclarations: Object.entries(T).map(([name, t]) => ({ name, description: t.desc, parameters: { type: 'OBJECT', properties: Object.fromEntries(Object.entries(t.args).map(([k, d]) => [k, typeof d === 'string' ? S(d) : d])), required: t.need } })) }];
export const label = n => T[n]?.say || 'Bakıyorum';
export async function runTool(name, args, ctx) {
  try { if (!Object.hasOwn(T, name)) return { data: { hata: 'Böyle bir araç yok' } }; return await T[name].run(args || {}, ctx); }
  catch (e) { console.error(name, e); return { data: { hata: 'Şu an ulaşılamadı: ' + e.message } }; }
}
