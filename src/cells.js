// Yazı olarak gelen hücreyi gerçek sayı, tarih, yüzde ya da formüle çevirir.
const FN = { 'TOPLA.ÇARPIM': 'SUMPRODUCT', TOPLA: 'SUM', ORTALAMA: 'AVERAGE', EĞERORTALAMA: 'AVERAGEIF', EĞERHATA: 'IFERROR', EĞERSAY: 'COUNTIF', ÇOKEĞERSAY: 'COUNTIFS', EĞER: 'IF', ETOPLA: 'SUMIF', ÇOKETOPLA: 'SUMIFS', DÜŞEYARA: 'VLOOKUP', YATAYARA: 'HLOOKUP', İNDİS: 'INDEX', KAÇINCI: 'MATCH', MAK: 'MAX', MİN: 'MIN', BAĞ_DEĞ_SAY: 'COUNT', BAĞ_DEĞ_DOLU_SAY: 'COUNTA', BOŞLUKSAY: 'COUNTBLANK', YUVARLA: 'ROUND', YUKARIYUVARLA: 'ROUNDUP', AŞAĞIYUVARLA: 'ROUNDDOWN', TAMSAYI: 'INT', MUTLAK: 'ABS', ÇARPIM: 'PRODUCT', BUGÜN: 'TODAY', ŞİMDİ: 'NOW', YIL: 'YEAR', AY: 'MONTH', GÜN: 'DAY', TARİH: 'DATE', VE: 'AND', YADA: 'OR', DEĞİL: 'NOT', SOLDAN: 'LEFT', SAĞDAN: 'RIGHT', PARÇAAL: 'MID', UZUNLUK: 'LEN', BİRLEŞTİR: 'CONCATENATE', METNEÇEVİR: 'TEXT', ALTTOPLAM: 'SUBTOTAL', DEVRESEL_ÖDEME: 'PMT', XLOOKUP: '_xlfn.XLOOKUP', ÇAPRAZARA: '_xlfn.XLOOKUP' };
export function formula(f) {
  const tr = f.includes(';'); let d = 0, q = false; // parantez dışındaki virgül ondalıktır: =B8*0,2
  f = [...f].map(c => { if (c === '"') q = !q; if (!q) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) return '.'; } return c; }).join('');
  return f.replace(/^=/, '').split(/("[^"]*")/).map((p, i) => i % 2 ? p : (tr ? p.replace(/(\d),(\d)/g, '$1.$2').replace(/;/g, ',') : p).replace(/[A-Za-zÇĞİÖŞÜçğıöşü_][\w.ÇĞİÖŞÜçğıöşü]*(?=\()/g, n => FN[n.toLocaleUpperCase('tr')] || FN[n.toUpperCase()] || n.toUpperCase())).join('');
}
const CUR = { tl: 'TL', '₺': 'TL', try: 'TL', $: '$', usd: '$', '€': '€', eur: '€' };
export function cell(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return { value: v, type: Date, format: 'dd.mm.yyyy' };
  if (typeof v === 'number') return { value: v, type: Number }; if (typeof v === 'boolean') return { value: v, type: Boolean };
  const s = String(v).replace(/\*\*(.+?)\*\*/g, '$1').trim(); let m;
  if (/^=.+/.test(s) && !/[|[\]]|WEBSERVICE|HYPERLINK|WEBHİZMETİ|KÖPRÜ/i.test(s)) return { formula: formula(s), type: /^(IF|TEXT|CONCAT|LEFT|RIGHT|MID)/.test(formula(s)) && /"/.test(s) ? String : Number };
  if ((m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/)) && +m[2] <= 12 && +m[1] <= 31) return { value: new Date(Date.UTC(+m[3], m[2] - 1, +m[1])), type: Date, format: 'dd.mm.yyyy' };
  if ((m = s.match(/^(\d{4})-(\d\d)-(\d\d)$/))) return { value: new Date(Date.UTC(+m[1], m[2] - 1, +m[3])), type: Date, format: 'dd.mm.yyyy' };
  const cur = s.match(/^(₺|\$|€)|(TL|TRY|₺|USD|\$|EUR|€)$/i), pct = /^%|%$/.test(s), n = s.replace(/^(₺|\$|€|%)\s*|\s*(TL|TRY|₺|USD|\$|EUR|€|%)$/gi, '').trim();
  let x = NaN;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(n)) x = +n.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(n)) x = +n.replace(/,/g, '');
  else if (/^-?(0|[1-9]\d{0,8})([.,]\d+)?$/.test(n)) x = +n.replace(',', '.'); // telefon ve kimlik gibi uzun sayılar yazı kalır
  if (!Number.isFinite(x)) return { value: s, type: String };
  const dec = /[.,]\d{1,2}$/.test(n) && x % 1 !== 0 || /,\d+$/.test(n);
  if (pct) return { value: x / 100, type: Number, format: dec ? '0.00%' : '0%' };
  if (cur) return { value: x, type: Number, format: `#,##0.00 "${CUR[(cur[1] || cur[2]).toLowerCase()]}"` };
  return { value: x, type: Number, ...(dec ? { format: '#,##0.00' } : /\.\d{3}/.test(n) ? { format: '#,##0' } : {}) };
}
