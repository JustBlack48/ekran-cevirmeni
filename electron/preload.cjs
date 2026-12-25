const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('irgat', {
  shot: () => ipcRenderer.invoke('shot'), show: () => ipcRenderer.invoke('show'), login: v => ipcRenderer.invoke('login', v),
  onHide: f => ipcRenderer.on('hide', () => f()), onShow: f => ipcRenderer.on('show', () => f())
});
