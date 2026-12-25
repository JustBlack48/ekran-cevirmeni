// Gün hesapları. Gün anahtarı: YYYY-AA-GG (yerel).
export const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const day = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
export const plus = (k, n) => { const d = day(k); d.setDate(d.getDate() + n); return key(d); };
export const diff = (a, b) => Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 864e5);
const ymd = k => { const [y, m, d] = k.split('-').map(Number); return [y, m - 1, d]; }, last = (y, m) => new Date(y, m + 1, 0).getDate();
export const REP = { '': 'Tekrarlama', gun: 'Her gün', haftaici: 'Hafta içi her gün', hafta: 'Her hafta', ikihafta: 'İki haftada bir', ay: 'Her ay', yil: 'Her yıl' };
export function occurs(p, k) {
  if (k < p.gun || p.son && k > p.son || p.haric?.includes(k)) return false; if (k === p.gun) return true; if (!p.tekrar) return false;
  const n = diff(p.gun, k), [y, m, d] = ymd(k), [, m0, d0] = ymd(p.gun), w = day(k).getDay(), fits = d === Math.min(d0, last(y, m));
  switch (p.tekrar) { case 'gun': return true; case 'haftaici': return w > 0 && w < 6; case 'hafta': return n % 7 === 0; case 'ikihafta': return n % 14 === 0; case 'ay': return fits; case 'yil': return m === m0 && fits; } return false;
}
export const HOL = { '01-01': 'Yılbaşı', '04-23': 'Ulusal Egemenlik ve Çocuk Bayramı', '05-01': 'Emek ve Dayanışma Günü', '05-19': 'Atatürk’ü Anma, Gençlik ve Spor Bayramı', '07-15': 'Demokrasi ve Milli Birlik Günü', '08-30': 'Zafer Bayramı', '10-29': 'Cumhuriyet Bayramı' };
export const holiday = k => HOL[k.slice(5)];
// Hatırlatma zamanı. Saatsiz planda gün 09:00 sayılır.
export function alarmAt(p, k) { if (p.hat == null || p.hat === '') return 0; const d = day(k), [h, m] = (p.saat || '09:00').split(':').map(Number); d.setHours(h, m, 0, 0); return d.getTime() - p.hat * 60000; }
export const alarmId = (p, at) => { let h = 2166136261; for (const c of `${p.id}|${at}|${p.ad}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 2147483000 + 1; };
export function alarms(plans, from, days, max = 200) { const o = [], k0 = key(new Date(from)); for (const p of plans) { if (p.hat == null || p.hat === '') continue; for (let i = 0; i <= days + 8; i++) { const k = plus(k0, i); if (!occurs(p, k) || p.bitti?.includes(k)) continue; const at = alarmAt(p, k); if (at > from && at <= from + days * 864e5) o.push({ id: alarmId(p, at), at, text: p.ad, gun: k, saat: p.saat, not: p.not }); if (!p.tekrar) break; } } return o.sort((a, b) => a.at - b.at).slice(0, max); }
// "14:30 dişçi", "9.15 toplantı", "saat 8 spor" → saat ve başlık
export function quick(t) { const m = t.trim().match(/^(?:saat\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:['’]?\s*(?:de|da|te|ta))?\s+(.+)$/i) || t.trim().match(/^saat\s+([01]?\d|2[0-3])()(?:['’]?\s*(?:de|da|te|ta))?\s+(.+)$/i); return m ? { saat: `${m[1].padStart(2, '0')}:${m[2] || '00'}`, ad: m[3].trim() } : { saat: '', ad: t.trim() }; }
