// Sayfa düzenleri. Tek tanım: hem ekrana hem PDF'e aynı çizgiler gider. Birim: A4 = 794x1123.
export const PAPERS = [['bos', 'Boş'], ['cizgili', 'Çizgili'], ['kareli', 'Kareli'], ['noktali', 'Noktalı'], ['milimetrik', 'Milimetrik'], ['cornell', 'Cornell'], ['yapilacak', 'Yapılacaklar'], ['haftalik', 'Haftalık plan'], ['nota', 'Nota']];
export const TONES = { beyaz: ['#ffffff', '#c9d6e6', '#e3a0a0', '#5b6b7d'], krem: ['#fbf4e2', '#dccfae', '#dba58f', '#7b6b45'], yesil: ['#eaf3ea', '#bdd3c0', '#d8a79a', '#4d6a55'], koyu: ['#1d2329', '#39434d', '#7a4a4a', '#a9b5c0'] };
export const GAPS = { dar: [24, 19], normal: [32, 26], genis: [40, 38] };
export const size = p => p.yatay ? [1123, 794] : [794, 1123];
export const lineGap = p => ['cizgili', 'cornell'].includes(p.duzen) ? GAPS[p.aralik || 'normal'][0] : p.duzen === 'yapilacak' ? 40 : ['kareli', 'noktali'].includes(p.duzen) ? GAPS[p.aralik || 'normal'][1] : 0;
export const lineTop = p => ['cizgili', 'cornell', 'yapilacak'].includes(p.duzen) ? 96 : 0;
// Çıktı: {l:[x1,y1,x2,y2],c,w} çizgi, {d:[x,y,r],c} nokta, {t,x,y,s,c} yazı, {r:[x,y,w,h],c,w} çerçeve
export function lines(p) {
  const [W, H] = size(p), [, L, M, T] = TONES[p.ton] || TONES.beyaz, o = [], g = GAPS[p.aralik || 'normal'], h = (y, x = 0, x2 = W, c = L, w = 1) => o.push({ l: [x, y, x2, y], c, w }), v = (x, y = 0, y2 = H, c = L, w = 1) => o.push({ l: [x, y, x, y2], c, w });
  switch (p.duzen) {
    case 'cizgili': for (let y = 96; y < H - 20; y += g[0]) h(y); v(76, 0, H, M, 1.2); break;
    case 'kareli': for (let y = g[1]; y < H; y += g[1]) h(y); for (let x = g[1]; x < W; x += g[1]) v(x); break;
    case 'noktali': for (let y = g[1]; y < H; y += g[1]) for (let x = g[1]; x < W; x += g[1]) o.push({ d: [x, y, 1.3], c: T + '88' }); break;
    case 'milimetrik': { const m = 3.78; for (let i = 1; i * m < Math.max(W, H); i++) { const w = i % 10 ? i % 5 ? .35 : .7 : 1.2; if (i * m < H) h(i * m, 0, W, L, w); if (i * m < W) v(i * m, 0, H, L, w); } break; }
    case 'cornell': { const b = H - 200; for (let y = 96 + g[0]; y < b - 6; y += g[0]) h(y, 232, W - 30); h(96, 0, W, T, 1.4); v(220, 96, b, T, 1.4); h(b, 0, W, T, 1.4); o.push({ t: 'Konu', x: 30, y: 60, s: 13, c: T }, { t: 'Anahtar noktalar', x: 30, y: 122, s: 13, c: T }, { t: 'Özet', x: 30, y: b + 26, s: 13, c: T }); break; }
    case 'yapilacak': for (let y = 136; y < H - 30; y += 40) { h(y, 96, W - 50); o.push({ r: [56, y - 26, 20, 20], c: T, w: 1.4 }); } break;
    case 'haftalik': { const G = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar', 'Notlar'], C = p.yatay ? 4 : 2, R = 8 / C, x0 = 36, y0 = 70, w = (W - 72 - (C - 1) * 14) / C, hh = (H - 110 - (R - 1) * 14) / R; G.forEach((n, i) => { const x = x0 + (i % C) * (w + 14), y = y0 + Math.floor(i / C) * (hh + 14); o.push({ r: [x, y, w, hh], c: L, w: 1.3 }, { t: n, x: x + 12, y: y + 24, s: 14, c: T, b: 1 }); h(y + 34, x, x + w); }); break; }
    case 'nota': for (let y = 90; y < H - 80; y += 100) for (let i = 0; i < 5; i++) h(y + i * 11, 40, W - 40, T, .9); break;
  }
  return o;
}
