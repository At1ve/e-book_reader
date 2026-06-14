import { app, BrowserWindow, ipcMain, dialog, Tray, Menu, nativeImage } from 'electron'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

let win: BrowserWindow | null = null
let tray: Tray | null = null
const stateFile = path.join(app.getPath('userData'), 'window-state.json')
const recentFile = path.join(app.getPath('userData'), 'recent-files.json')

function loadWindowState(): { x?: number; y?: number; width: number; height: number; isMaximized: boolean } {
  try {
    if (fs.existsSync(stateFile)) {
      return JSON.parse(fs.readFileSync(stateFile, 'utf-8'))
    }
  } catch {}
  return { width: 1024, height: 768, isMaximized: false }
}

function saveWindowState(state: { x?: number; y?: number; width: number; height: number; isMaximized: boolean }) {
  try {
    fs.writeFileSync(stateFile, JSON.stringify(state))
  } catch {}
}

function loadRecentFiles(): string[] {
  try {
    if (fs.existsSync(recentFile)) {
      return JSON.parse(fs.readFileSync(recentFile, 'utf-8'))
    }
  } catch {}
  return []
}

function saveRecentFiles(files: string[]) {
  try {
    fs.writeFileSync(recentFile, JSON.stringify(files))
  } catch {}
}

function createWindow() {
  const state = loadWindowState()

  win = new BrowserWindow({
    x: state.x,
    y: state.y,
    width: state.width,
    height: state.height,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
    },
  })

  if (state.isMaximized) win.maximize()

  win.on('close', () => {
    if (win) {
      const bounds = win.getBounds()
      saveWindowState({
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        isMaximized: win.isMaximized(),
      })
    }
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL)
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

function createTray() {
  const icon = nativeImage.createEmpty()
  tray = new Tray(icon)
  const contextMenu = Menu.buildFromTemplate([
    { label: '显示窗口', click: () => win?.show() },
    { label: '退出', click: () => { tray?.destroy(); app.quit() } },
  ])
  tray.setToolTip('电子书阅读器')
  tray.setContextMenu(contextMenu)
  tray.on('double-click', () => win?.show())
}

const fileFilters = [
  { name: '所有支持的格式', extensions: ['epub', 'txt', 'md', 'docx', 'pdf', 'azw3', 'azw', 'kf8', 'fb2', 'cbz', 'cbr'] },
  { name: 'EPUB', extensions: ['epub'] },
  { name: 'TXT', extensions: ['txt'] },
  { name: 'Markdown', extensions: ['md'] },
  { name: 'DOCX', extensions: ['docx'] },
  { name: 'PDF', extensions: ['pdf'] },
  { name: 'AZW3', extensions: ['azw3', 'azw', 'kf8'] },
  { name: 'FB2', extensions: ['fb2'] },
  { name: 'CBZ/CBR', extensions: ['cbz', 'cbr'] },
]

app.whenReady().then(() => {
  Menu.setApplicationMenu(null)
  createWindow()

  ipcMain.handle('dialog:openFile', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: fileFilters,
    })
    if (canceled || filePaths.length === 0) return null
    return filePaths[0]
  })

  ipcMain.handle('dialog:openMultiFile', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile', 'multiSelections'],
      filters: fileFilters,
    })
    if (canceled || filePaths.length === 0) return null
    return filePaths
  })

  ipcMain.handle('fs:readFile', async (_, filePath: string) => {
    try {
      const buffer = await fs.promises.readFile(filePath)
      return buffer
    } catch (e) {
      console.error(e)
      return null
    }
  })

  ipcMain.handle('recent:getFiles', () => loadRecentFiles())
  ipcMain.handle('recent:addFile', (_, filePath: string) => {
    const files = [filePath, ...loadRecentFiles().filter((f) => f !== filePath)].slice(0, 10)
    saveRecentFiles(files)
  })

  ipcMain.handle('dialog:exportFile', async (_, data: string, defaultName: string) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      defaultPath: defaultName,
      filters: [
        { name: 'JSON', extensions: ['json'] },
        { name: 'Markdown', extensions: ['md'] },
        { name: 'HTML', extensions: ['html'] },
        { name: 'TXT', extensions: ['txt'] },
      ],
    })
    if (canceled || !filePath) return false
    try {
      await fs.promises.writeFile(filePath, data, 'utf-8')
      return true
    } catch {
      return false
    }
  })

  ipcMain.handle('opds:download', async (_, url: string, defaultName: string) => {
    try {
      const { canceled, filePath } = await dialog.showSaveDialog({
        defaultPath: defaultName,
        filters: fileFilters,
      })
      if (canceled || !filePath) return null
      const resp = await fetch(url)
      if (!resp.ok) return null
      const buffer = Buffer.from(await resp.arrayBuffer())
      await fs.promises.writeFile(filePath, buffer)
      return filePath
    } catch (e) {
      console.error('OPDS download error:', e)
      return null
    }
  })

  ipcMain.handle('dialog:importFile', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    })
    if (canceled || filePaths.length === 0) return null
    try {
      return await fs.promises.readFile(filePaths[0], 'utf-8')
    } catch {
      return null
    }
  })

  ipcMain.handle('book:openInWindow', async (_, bookId: string, title: string) => {
    const bookWin = new BrowserWindow({
      width: 1024,
      height: 768,
      title,
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
      },
    })
    bookWin.setTitle(title)

    const baseUrl = process.env.VITE_DEV_SERVER_URL
      ? `${process.env.VITE_DEV_SERVER_URL}`
      : `file://${path.join(__dirname, '../dist/index.html')}`
    const separator = baseUrl.includes('?') ? '&' : '?'
    bookWin.loadURL(`${baseUrl}${separator}bookId=${encodeURIComponent(bookId)}`)

    return true
  })

  ipcMain.handle('window:getState', () => {
    if (!win) return loadWindowState()
    const bounds = win.getBounds()
    return {
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      isMaximized: win.isMaximized(),
    }
  })

  ipcMain.handle('window:saveState', (_, state) => saveWindowState(state))
  ipcMain.handle('window:toggleDevTools', (event) => {
    const w = BrowserWindow.fromWebContents(event.sender)
    if (w) w.webContents.toggleDevTools()
  })

  ipcMain.handle('tray:set', (_, enabled: boolean) => {
    if (enabled && !tray) createTray()
    else if (!enabled && tray) { tray.destroy(); tray = null }
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
