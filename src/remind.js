import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
const native = Capacitor.isNativePlatform();
export const when = t => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long', hour: '2-digit', minute: '2-digit' });

export async function add(r) { // kurulabildiyse true
  if (r.at <= Date.now()) return false;
  if (!native) return Notification.permission === 'granted' || await Notification.requestPermission() === 'granted';
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return false;
  await LocalNotifications.schedule({ notifications: [{ id: r.id, title: 'Irgat', body: r.text, schedule: { at: new Date(r.at), allowWhileIdle: true } }] });
  return true;
}
export const drop = r => native ? LocalNotifications.cancel({ notifications: [{ id: r.id }] }).catch(() => { }) : 0;

// Bilgisayarda bildirimi uygulama kendisi gösterir. Telefonda Android halleder.
export function watch(list, changed) {
  const tick = () => {
    const due = list().filter(r => r.at <= Date.now()); if (!due.length) return;
    if (!native) due.forEach(r => { const n = new Notification(Date.now() - r.at > 120000 ? `Irgat: kaçan hatırlatma (${when(r.at)})` : 'Irgat', { body: r.text, requireInteraction: true }); n.onclick = () => window.irgat?.show(); });
    changed(due);
  };
  tick(); setInterval(tick, 10000);
}

/* ---------- Planlar ---------- */
const PK = 'irgat.plan.kurulu', LK = 'irgat.plan.son';
export async function allow() { if (native) return (await LocalNotifications.requestPermissions()).display === 'granted'; return Notification.permission === 'granted' || await Notification.requestPermission() === 'granted'; }
const body = a => [a.saat ? `${a.saat} ${a.text}` : a.text, a.not].filter(Boolean).join('\n').slice(0, 300);
// Telefonda: önümüzdeki 60 günün hatırlatmalarını Android'e kurar, değişenleri günceller.
export async function sync(list, force) {
  if (!native) return; let old = []; try { old = JSON.parse(localStorage.getItem(PK)) || []; } catch { }
  const want = new Set(list.map(a => a.id)), had = new Set(old), gone = old.filter(i => !want.has(i)), add = force ? list : list.filter(a => !had.has(a.id));
  if (gone.length) await LocalNotifications.cancel({ notifications: gone.map(id => ({ id })) });
  if (add.length) { if ((await LocalNotifications.checkPermissions()).display !== 'granted') { localStorage.setItem(PK, JSON.stringify(old.filter(i => want.has(i)))); return; } await LocalNotifications.schedule({ notifications: add.map(a => ({ id: a.id, title: 'Irgat: plan', body: body(a), schedule: { at: new Date(a.at), allowWhileIdle: true }, extra: { gun: a.gun } })) }); }
  localStorage.setItem(PK, JSON.stringify([...want]));
}
export function start(next, since) {
  if (native) return void setTimeout(() => sync(next(), true).catch(e => console.error(e)), 1500); // her açılışta tazele: güncelleme alarmları silebilir
  const tick = () => { const now = Date.now(), last = Math.max(+localStorage.getItem(LK) || now, now - 2 * 864e5); const due = since(last).filter(a => a.at <= now); localStorage.setItem(LK, now); due.forEach(a => { const n = new Notification(now - a.at > 120000 ? `Irgat: kaçan plan (${when(a.at)})` : 'Irgat: plan', { body: body(a), requireInteraction: true }); n.onclick = () => { window.irgat?.show(); window.dispatchEvent(new CustomEvent('plan-ac', { detail: a.gun })); }; }); };
  tick(); setInterval(tick, 10000);
}
if (native) LocalNotifications.addListener('localNotificationActionPerformed', e => { const g = e.notification?.extra?.gun; if (g) setTimeout(() => window.dispatchEvent(new CustomEvent('plan-ac', { detail: g })), 400); });
