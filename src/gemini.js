import { CapacitorHttp } from '@capacitor/core';
const API = 'https://generativelanguage.googleapis.com/v1beta/models';
// Hepsi ücretsiz katmanda. Birinin kotası dolarsa sıradakine geçilir.
export const MODELS = ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

export async function checkKey(key) {
  let r; try { r = await fetch(API + '?pageSize=1', { headers: { 'x-goog-api-key': key } }); } catch { return 'İnternete ulaşılamadı. Bağlantını kontrol edip tekrar dene.'; }
  if (r.ok) return '';
  return r.status < 500 ? 'Google bu anahtarı kabul etmedi. Baştan sona eksiksiz kopyaladığını kontrol et.' : 'Google şu an cevap vermiyor. Biraz sonra tekrar dene.';
}

const FIRST = 6000, FIRST_MEDIA = 12000, IDLE = 15000; // ms: ilk cevap ve parçalar arası en uzun bekleme
const NET = 'İnternete ulaşılamadı. Bağlantını kontrol edip tekrar dene.';
class Next extends Error { } // bu model olmadı, sıradakini dene

function problem(status, body) {
  if (status === 401 || status === 403 || /API.key/i.test(body)) return new Error(`Gemini anahtarı kabul edilmedi (kod ${status}). Ayarlar’dan anahtarını yenile.`);
  if ([400, 404, 408, 429].includes(status) || status >= 500) return new Next(String(status));
  let m = ''; try { const j = JSON.parse(body); m = (Array.isArray(j) ? j[0] : j).error.message; } catch { }
  return new Error(`Gemini isteği reddetti (kod ${status}). ${m.slice(0, 200)}`);
}
function pick(d) { const c = d.candidates?.[0]; return { why: c?.finishReason || d.promptFeedback?.blockReason || '', text: (c?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join('') }; }
const blocked = why => why && !['STOP', 'MAX_TOKENS'].includes(why) ? new Error('Gemini bu soruya cevap vermedi. Soruyu farklı yazmayı dene.') : new Next('boş cevap');

async function stream(model, { key, payload, onText, signal, media }) {
  const first = media ? FIRST_MEDIA : FIRST, ctl = new AbortController(), stop = () => ctl.abort(); let late = false, tm;
  const arm = ms => { clearTimeout(tm); tm = setTimeout(() => { late = true; stop(); }, ms); };
  signal.addEventListener('abort', stop); let all = '', why = '';
  try {
    arm(first);
    const r = await fetch(`${API}/${model}:streamGenerateContent?alt=sse`, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: payload });
    if (!r.ok) throw problem(r.status, await r.text());
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
    const line = l => { if (!l.startsWith('data:')) return; let d; try { d = JSON.parse(l.slice(5)); } catch { return; } const p = pick(d); why = p.why || why; if (p.text) { all += p.text; onText(all); } };
    for (;;) { const { done, value } = await rd.read(); if (done) break; arm(all ? IDLE : first); buf += dec.decode(value, { stream: true }); const ls = buf.split(/\r?\n/); buf = ls.pop(); ls.forEach(line); }
    line(buf); if (!all) throw blocked(why); return all;
  } catch (e) {
    if (signal.aborted) throw new DOMException('Durduruldu', 'AbortError');
    if (late) throw new Next('süre doldu');
    if (e instanceof TypeError) throw new Next('bağlantı');
    throw e;
  } finally { clearTimeout(tm); signal.removeEventListener('abort', stop); }
}

// Akış hiç çalışmazsa cevabı tek parça halinde, telefonun kendi ağ katmanıyla iste.
async function whole(model, { key, payload, onText, signal }) {
  const gone = new Promise((_, no) => { signal.addEventListener('abort', () => no(new DOMException('Durduruldu', 'AbortError'))); setTimeout(() => no(new Next('süre doldu')), 30000); });
  const req = CapacitorHttp.post({ url: `${API}/${model}:generateContent`, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, data: JSON.parse(payload), connectTimeout: 10000, readTimeout: 28000 })
    .catch(() => { throw new Next('bağlantı'); });
  const r = await Promise.race([req, gone]);
  if (r.status !== 200) throw problem(r.status, typeof r.data === 'string' ? r.data : JSON.stringify(r.data));
  const p = pick(typeof r.data === 'string' ? JSON.parse(r.data) : r.data); if (!p.text) throw blocked(p.why); onText(p.text); return p.text;
}

let noStream = false; // akış bir kez takıldıysa uygulama kapanana kadar kullanma

export async function ask({ key, system, contents, onText, onStatus, signal }) {
  const media = contents.at(-1).parts.some(p => p.inline_data), log = [], tries = [[noStream ? whole : stream, MODELS[0], true], [whole, MODELS[1], false], [whole, MODELS[2], false]];
  for (const [fn, model, low] of tries) {
    const payload = JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents, ...(low ? { generationConfig: { thinkingConfig: { thinkingLevel: 'minimal' } } } : {}) });
    try { const t = await fn(model, { key, payload, onText, signal, media }); if (fn === whole && log[0]?.endsWith('süre doldu')) noStream = true; return t; }
    catch (e) { if (!(e instanceof Next)) throw e; log.push(`${model.replace('gemini-', '')}: ${e.message}`); onStatus?.('Gemini geç cevap veriyor, başka modeli deniyorum'); }
  }
  const all = x => log.every(l => l.endsWith(x)), note = ` (${log.join(', ')})`;
  if (all('bağlantı')) throw new Error(NET + note);
  throw new Error((log.some(l => l.endsWith('429')) ? 'Ücretsiz kullanım sınırına ulaştın. Bir dakika sonra dene, yine olmazsa günlük hakkın dolmuştur. Senden ücret alınmaz.' : 'Gemini şu an cevap vermiyor. Biraz sonra tekrar dene.') + note);
}
