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
