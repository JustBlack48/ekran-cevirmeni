// Dosya ve fotoğrafları bu cihazda saklar, uygulama kapanınca kaybolmazlar.
const db = new Promise((ok, no) => { const r = indexedDB.open('irgat', 1); r.onupgradeneeded = () => r.result.createObjectStore('ek'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (mode, f) => { const t = (await db).transaction('ek', mode), r = f(t.objectStore('ek')); return new Promise((ok, no) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
export const put = (id, v) => run('readwrite', s => s.put(v, id)).catch(e => console.error('Ek saklanamadı', e));
export async function load(docs, photos, ids) {
  try { const k = await run('readonly', s => s.getAllKeys()), v = await run('readonly', s => s.getAll()); k.forEach((id, i) => { if (!ids.has(id)) return del([id]); (v[i].full ? photos : docs).set(id, v[i].full || v[i]); }); } catch (e) { console.error(e); }
}
export const del = ids => run('readwrite', s => { let r; ids.forEach(i => r = s.delete(i)); return r || {}; }).catch(e => console.error(e));
