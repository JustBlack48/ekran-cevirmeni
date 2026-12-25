// Yeni sürümü GitHub'dan arka planda indirir. Kapatınca ya da düğmeyle kurulur.
const { app, ipcMain } = require('electron');
const { autoUpdater: u } = require('electron-updater');
module.exports = (win, beforeQuit, smoke) => {
  let ready = null; u.logger = smoke ? console : null; u.allowDowngrade = false;
  u.on('error', e => console.error('Güncelleme', e));
  u.on('update-downloaded', i => { ready = { ready: true, version: i.version }; win.webContents.send('update', ready); if (smoke) { console.log('INDI', i.version); beforeQuit(); u.quitAndInstall(true, false); } });
  ipcMain.handle('version', () => app.getVersion());
  ipcMain.handle('update', () => { if (ready) { beforeQuit(); u.quitAndInstall(true, true); } });
  const check = async () => {
    if (!app.isPackaged) return 'Deneme sürümü.';
    if (ready) { win.webContents.send('update', ready); return 'Yeni sürüm kurulmaya hazır.'; }
    try { const r = await u.checkForUpdates(); return r?.isUpdateAvailable ? 'Yeni sürüm bulundu, arka planda iniyor.' : 'Irgat güncel.'; }
    catch { return 'Güncelleme denetlenemedi. İnternetini kontrol et.'; }
  };
  ipcMain.handle('check', check); if (smoke) check();
};
