import { ipcRenderer, contextBridge } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  openFileDialog: () => ipcRenderer.invoke('dialog:openFile'),
  readFile: (filePath: string) => ipcRenderer.invoke('fs:readFile', filePath),
  openMultiFileDialog: () => ipcRenderer.invoke('dialog:openMultiFile'),
  getRecentFiles: () => ipcRenderer.invoke('recent:getFiles'),
  addRecentFile: (path: string) => ipcRenderer.invoke('recent:addFile', path),
  exportFile: (data: string, defaultName: string) => ipcRenderer.invoke('dialog:exportFile', data, defaultName),
  importFile: () => ipcRenderer.invoke('dialog:importFile'),
  getWindowState: () => ipcRenderer.invoke('window:getState'),
  saveWindowState: (state: any) => ipcRenderer.invoke('window:saveState', state),
  setTray: (enabled: boolean) => ipcRenderer.invoke('tray:set', enabled),
  downloadOpdsBook: (url: string, defaultName: string) => ipcRenderer.invoke('opds:download', url, defaultName),
  openBookInWindow: (bookId: string, title: string) => ipcRenderer.invoke('book:openInWindow', bookId, title),
  toggleDevTools: () => ipcRenderer.invoke('window:toggleDevTools'),
})
