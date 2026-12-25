const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('irgat', {
  shot: () => ipcRenderer.invoke('shot'), show: () => ipcRenderer.invoke('show'), login: v => ipcRenderer.invoke('login', v),
  save: (n, b) => ipcRenderer.invoke('save', n, b), open: p => ipcRenderer.invoke('open', p), reveal: p => ipcRenderer.invoke('reveal', p), get: u => ipcRenderer.invoke('get', u), version: () => ipcRenderer.invoke('version'), check: () => ipcRenderer.invoke('check'), update: () => ipcRenderer.invoke('update'),
  onUpdate: f => ipcRenderer.on('update', (_, u) => f(u)), onHide: f => ipcRenderer.on('hide', () => f()), onShow: f => ipcRenderer.on('show', () => f())
});
