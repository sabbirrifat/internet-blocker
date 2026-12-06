import { promises as fs } from 'node:fs'
import { release } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, net, protocol, shell } from 'electron'
import type { SystemInfo } from '@shared/types'
import { isElevated } from './admin'
import { registerIpc } from './ipc'
import * as library from './library'
import { resourcesDir } from './powershell'
import { fetchSteamCdnArt, iconFile } from './scanner/art'
import { scanLibrary } from './scanner'

protocol.registerSchemesAsPrivileged([
  { scheme: 'ib', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }
])

const windowsBuild = Number(release().split('.')[2] ?? 0)
const micaSupported = windowsBuild >= 22621

function systemInfo(): SystemInfo {
  return {
    isAdmin: isElevated(),
    isPackaged: app.isPackaged,
    appVersion: app.getVersion(),
    windowsBuild,
    mica: micaSupported
  }
}

/** Serves icons and artwork for library entries. Only files the scanner found are reachable. */
function registerAssetProtocol(): void {
  protocol.handle('ib', async (request) => {
    const url = new URL(request.url)
    const kind = url.hostname
    const id = decodeURIComponent(url.pathname.replace(/^\//, ''))
    const entry = library.getEntry(id)
    if (!entry) return new Response(null, { status: 404 })
    let file: string | null = null
    try {
      if (kind === 'icon') {
        const sources = [entry.iconSource, entry.mainExe].filter((s, i, a): s is string => !!s && a.indexOf(s) === i)
        for (const s of sources) {
          file = await iconFile(s)
          if (file) break
        }
      } else if (kind === 'cover') {
        file = entry.coverPath ?? (entry.steamAppId ? await fetchSteamCdnArt(entry.steamAppId, 'cover') : null)
      } else if (kind === 'hero') {
        file = entry.heroPath ?? (entry.steamAppId ? await fetchSteamCdnArt(entry.steamAppId, 'hero') : null)
      }
    } catch {
      file = null
    }
    if (!file) return new Response(null, { status: 404 })
    const res = await net.fetch(pathToFileURL(file).toString())
    const headers = new Headers(res.headers)
    headers.set('Cache-Control', 'max-age=86400')
    return new Response(res.body, { status: res.status, headers })
  })
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1040,
    minHeight: 680,
    show: false,
    title: 'Internet Blocker',
    icon: join(resourcesDir(), 'icon.png'),
    backgroundColor: micaSupported ? '#00000000' : '#0b0d12',
    backgroundMaterial: micaSupported ? 'mica' : undefined,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#c9cdd8', height: 44 },
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  })

  win.once('ready-to-show', () => (captureDir ? win.showInactive() : win.show()))
  if (captureDir) void captureScreens(win, captureDir)

  // Links open in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('http://localhost') && !url.startsWith('file://')) event.preventDefault()
  })

  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))
  return win
}

/** `electron . --scan-dump <file>` writes the scan result as JSON and exits (used for testing). */
async function scanDump(target: string): Promise<void> {
  const started = Date.now()
  const entries = await scanLibrary((p) => process.stdout.write(`${p.phase} (apps ${p.apps}, games ${p.games})\n`))
  await fs.writeFile(target, JSON.stringify({ ms: Date.now() - started, entries }, null, 2), 'utf8')
  process.stdout.write(`Wrote ${entries.length} entries to ${target} in ${Date.now() - started} ms\n`)
}

/**
 * Development aid: `electron . --capture <dir>` opens the real window, clicks through
 * the main screens and saves a PNG of each, then quits.
 */
const captureIndex = app.isPackaged ? -1 : process.argv.indexOf('--capture')
const captureDir = captureIndex > -1 ? (process.argv[captureIndex + 1] ?? process.cwd()) : null

async function captureScreens(win: BrowserWindow, dir: string): Promise<void> {
  const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
  const click = (selector: string, index = 0): Promise<unknown> =>
    win.webContents.executeJavaScript(`document.querySelectorAll(${JSON.stringify(selector)})[${index}]?.click()`)
  const shot = async (name: string): Promise<void> => {
    const image = await win.webContents.capturePage()
    await fs.writeFile(join(dir, `${name}.png`), image.toPNG())
  }
  await new Promise<void>((r) => win.webContents.once('did-finish-load', () => r()))
  await fs.mkdir(dir, { recursive: true })
  await sleep(9000)
  await shot('1-apps')
  await click('main .grid button')
  await sleep(2500)
  await shot('2-app-details')
  await click('aside nav button', 1)
  await sleep(2500)
  await shot('3-games')
  await click('main .grid button')
  await sleep(2500)
  await shot('4-game-details')
  await click('aside nav button', 3)
  await sleep(1500)
  await shot('5-settings')
  app.quit()
}

const dumpIndex = process.argv.indexOf('--scan-dump')

if (dumpIndex > -1) {
  app.whenReady().then(async () => {
    try {
      await scanDump(process.argv[dumpIndex + 1] ?? join(process.cwd(), 'scan-dump.json'))
    } catch (e) {
      process.stderr.write(`${e instanceof Error ? e.stack : String(e)}\n`)
      process.exitCode = 1
    }
    app.quit()
  })
} else if (!app.requestSingleInstanceLock() && !process.argv.includes('--relaunched')) {
  app.quit()
} else {
  app.setAppUserModelId('com.internetblocker.app')

  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) {
      if (win.isMinimized()) win.restore()
      win.focus()
    }
  })

  app.whenReady().then(() => {
    registerAssetProtocol()
    registerIpc(systemInfo)
    createWindow()
  })

  app.on('window-all-closed', () => app.quit())
}
