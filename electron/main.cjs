const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, desktopCapturer, screen, session, shell, protocol, net, nativeImage } = require('electron');
const path = require('path'), { pathToFileURL } = require('url'), fs = require('fs');
const WWW = path.join(__dirname, '..', 'www'), HOME = 'app://irgat/', KEY = 'Control+Shift+Space', SMOKE = process.argv.includes('--smoke');
let win, tray, quitting = false;

app.commandLine.appendSwitch('lang', 'tr');
app.setAppUserModelId('com.irgat.asistan');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!SMOKE && !app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => show());
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { if (SMOKE) app.quit(); });

function show() { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); win.webContents.send('show'); }
const toggle = () => win.isVisible() && win.isFocused() ? win.hide() : show();

function create() {
  win = new BrowserWindow({ width: 1120, height: 780, minWidth: 380, minHeight: 520, show: false, autoHideMenuBar: true, backgroundColor: '#edf2ee', icon: path.join(WWW, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  win.loadURL(HOME);
  win.once('ready-to-show', () => { if (!process.argv.includes('--hidden')) win.show(); });
  win.on('hide', () => win.webContents.send('hide')); win.on('minimize', () => win.webContents.send('hide'));
  win.on('close', e => { if (!quitting && !SMOKE) { e.preventDefault(); win.hide(); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(HOME)) e.preventDefault(); });
}

app.whenReady().then(async () => {
  protocol.handle('app', q => {
    const f = path.normalize(path.join(WWW, decodeURIComponent(new URL(q.url).pathname).replace(/\/$/, '/index.html')));
    return f.startsWith(WWW + path.sep) && fs.existsSync(f) ? net.fetch(pathToFileURL(f).toString()) : new Response('', { status: 404 });
  });
  const ok = ['media', 'notifications', 'clipboard-sanitized-write'];
  session.defaultSession.setPermissionRequestHandler((wc, p, cb) => cb(ok.includes(p) && wc.getURL().startsWith(HOME)));
  session.defaultSession.setPermissionCheckHandler((wc, p, origin) => ok.includes(p) && origin.startsWith('app://irgat'));
  // Ekran görüntüsü yalnızca kullanıcı düğmeye basınca alınır.
  ipcMain.handle('shot', async () => {
    const d = screen.getDisplayMatching(win.getBounds()), size = { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) };
    win.setOpacity(0); await new Promise(r => setTimeout(r, 250));
    try { const s = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size }); return (s.find(x => x.display_id === String(d.id)) || s[0]).thumbnail.toDataURL(); } finally { win.setOpacity(1); win.focus(); }
  });
  ipcMain.handle('get', async (_, u) => {
    if (!/^https:\/\//.test(u) || /^https:\/\/(localhost|[\d.]+|\[)/i.test(u)) throw new Error('Adres uygun değil');
    const r = await net.fetch(u, { credentials: 'omit', signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    return (await r.text()).slice(0, 3e6);
  });
  // Yalnızca İndirilenler'deki, Irgat'ın ürettiği türden dosyalar kaydedilir ve açılır.
  const DL = app.getPath('downloads'), OKX = /\.(xlsx|docx|pptx|pdf|csv|txt|md|html|json|xml|srt|ics)$/i;
  const mine = p => { const f = path.resolve(String(p)); if (path.dirname(f) !== path.resolve(DL) || !OKX.test(f)) throw new Error('Uygun değil'); if (!fs.existsSync(f)) throw new Error('YOK'); return f; };
  ipcMain.handle('save', (_, name, data) => {
    const n = path.basename(String(name)); if (!OKX.test(n)) throw new Error('Uygun değil'); const e = path.extname(n), b = n.slice(0, -e.length); fs.mkdirSync(DL, { recursive: true });
    for (let i = 1; ; i++) { const f = path.join(DL, i > 1 ? `${b} (${i})${e}` : n); try { fs.writeFileSync(f, Buffer.from(data), { flag: 'wx' }); return f; } catch (x) { if (x.code !== 'EEXIST' || i > 500) throw x; } }
  });
  ipcMain.handle('open', async (_, p) => { const r = await shell.openPath(mine(p)); if (r) throw new Error(r); });
  ipcMain.handle('reveal', (_, p) => shell.showItemInFolder(mine(p)));
  ipcMain.handle('show', show);
  ipcMain.handle('login', (_, v) => { if (typeof v === 'boolean') app.setLoginItemSettings({ openAtLogin: v, args: ['--hidden'] }); return app.getLoginItemSettings({ args: ['--hidden'] }).openAtLogin; });
  create(); require('./guncelle.cjs')(win, () => { quitting = true; }, process.argv.includes('--smoke-update'));
  if (SMOKE) return require('./smoke.cjs')(win, app);
  tray = new Tray(nativeImage.createFromPath(path.join(WWW, 'icon.png')).resize({ width: 16, height: 16 })); tray.setToolTip('Irgat'); tray.on('click', toggle);
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Irgat’ı aç (Ctrl+Shift+Boşluk)', click: show }, { label: 'Çıkış', click: () => app.quit() }]));
  globalShortcut.register(KEY, toggle);
});
