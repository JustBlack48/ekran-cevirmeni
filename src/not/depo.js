// Notlar yalnızca bu cihazda durur. Liste bilgisi, sayfalar ve görseller ayrı saklanır ki liste hızlı açılsın.
const db = new Promise((ok, no) => { const r = indexedDB.open('irgat-not', 1); r.onupgradeneeded = () => ['liste', 'sayfa', 'gorsel'].forEach(s => r.result.createObjectStore(s)); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (stores, mode, f) => { const t = (await db).transaction(stores, mode), r = f(...stores.map(s => t.objectStore(s))); return new Promise((ok, no) => { t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };
export const list = () => tx(['liste'], 'readonly', s => s.getAll());
export const pages = id => tx(['sayfa'], 'readonly', s => s.get(id));
export const image = id => tx(['gorsel'], 'readonly', s => s.get(id));
export const putImage = (id, url) => tx(['gorsel'], 'readwrite', s => s.put(url, id));
export const save = (meta, pg) => tx(['liste', 'sayfa'], 'readwrite', (l, s) => { l.put(meta, meta.id); if (pg) s.put(pg, meta.id); });
export const imgIds = pg => [...new Set(pg.flatMap(p => p.items.filter(i => i.t === 'g').map(i => i.id)))];
export async function remove(id) { const mine = imgIds(await pages(id) || []), all = await tx(['sayfa'], 'readonly', s => s.getAll()), keys = await tx(['sayfa'], 'readonly', s => s.getAllKeys()), used = new Set(all.filter((_, i) => keys[i] !== id).flatMap(imgIds)); await tx(['liste', 'sayfa', 'gorsel'], 'readwrite', (l, s, g) => { l.delete(id); s.delete(id); mine.filter(i => !used.has(i)).forEach(i => g.delete(i)); }); }
export async function backup(planlar) { const L = await list(), out = { irgatNot: 1, tarih: new Date().toISOString(), notlar: [], gorseller: {}, planlar }; for (const m of L) { const p = await pages(m.id) || []; out.notlar.push({ meta: m, sayfalar: p }); for (const i of imgIds(p)) out.gorseller[i] ||= await image(i); } return JSON.stringify(out); }
export async function restore(text) {
  const d = JSON.parse(text); if (d.irgatNot !== 1 || !Array.isArray(d.notlar)) throw new Error('yedek değil'); const have = new Map((await list()).map(m => [m.id, m])); let n = 0;
  for (const [k, v] of Object.entries(d.gorseller || {})) if (/^data:image\/(png|jpeg);base64,/.test(v)) await putImage(k, v);
  for (const { meta: m, sayfalar: p } of d.notlar) { if (!/^[\w-]{1,40}$/.test(m?.id) || !Array.isArray(p)) continue; if (!/^data:image\/jpeg;base64,[\w+/=]*$/.test(m.thumb || '')) m.thumb = ''; m.oran = +m.oran || .707; for (const f of ['n', 'ok', 'top', 'hat', 'pin', 'cop', 'updated', 'created']) m[f] = +m[f] || 0; const o = have.get(m.id); if (o && o.updated >= m.updated) continue; await save(m, p); n++; } return n;
}
