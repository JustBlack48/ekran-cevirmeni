const API = 'https://generativelanguage.googleapis.com/v1beta/models';
// Hepsi ücretsiz katmanda. Birinin kotası dolarsa sıradakine geçilir.
export const MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

export async function checkKey(key) {
  let r; try { r = await fetch(API + '?pageSize=1', { headers: { 'x-goog-api-key': key } }); } catch { return 'İnternete ulaşılamadı. Bağlantını kontrol edip tekrar dene.'; }
  if (r.ok) return '';
  return r.status < 500 ? 'Google bu anahtarı kabul etmedi. Baştan sona eksiksiz kopyaladığını kontrol et.' : 'Google şu an cevap vermiyor. Biraz sonra tekrar dene.';
}

export async function ask({ key, system, contents, onText, signal }) {
  let last = 0;
  for (const model of MODELS) {
    let r;
    const generationConfig = model === MODELS[0] ? { thinkingConfig: { thinkingLevel: 'low' } } : {};
    try {
      r = await fetch(`${API}/${model}:streamGenerateContent?alt=sse`, {
        method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents, generationConfig })
      });
    } catch (e) { if (e.name === 'AbortError') throw e; throw new Error('İnternete ulaşılamadı. Bağlantını kontrol edip tekrar dene.'); }
    if (!r.ok) {
      last = r.status; const body = await r.text();
      if (r.status === 401 || r.status === 403 || /API.key/i.test(body)) throw new Error('Gemini anahtarı kabul edilmedi. Ayarlar’dan anahtarını yenile.');
      if ([404, 429, 500, 503].includes(r.status)) continue;
      throw new Error(`Gemini isteği reddetti (kod ${r.status}).`);
    }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', all = '', why = '';
    const line = l => {
      if (!l.startsWith('data:')) return;
      let d; try { d = JSON.parse(l.slice(5)); } catch { return; }
      const c = d.candidates?.[0]; why = c?.finishReason || d.promptFeedback?.blockReason || why;
      for (const p of c?.content?.parts || []) if (p.text && !p.thought) all += p.text;
      if (all) onText(all);
    };
    try {
      for (;;) { const { done, value } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); const ls = buf.split(/\r?\n/); buf = ls.pop(); ls.forEach(line); }
      line(buf);
    } catch (e) { if (e.name === 'AbortError') throw e; throw new Error('Bağlantı cevabın ortasında koptu. Tekrar dene.'); }
    if (!all) throw new Error(why && why !== 'STOP' ? 'Gemini bu soruya cevap vermedi. Soruyu farklı yazmayı dene.' : 'Boş cevap geldi. Tekrar dene.');
    return all;
  }
  throw new Error(last === 429 ? 'Ücretsiz kullanım sınırına ulaştın. Bir dakika sonra dene, yine olmazsa günlük hakkın dolmuştur. Senden ücret alınmaz.' : 'Gemini şu an yoğun. Biraz sonra tekrar dene.');
}
