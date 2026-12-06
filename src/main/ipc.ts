import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { spawn } from 'node:child_process'
import { IPC } from '@shared/ipc'
import type { Category, ScanProgress, Settings, SystemInfo } from '@shared/types'
import { isElevated, relaunchAsAdmin } from './admin'
import * as library from './library'
import { loadState, saveState } from './state'

function broadcast(channel: string, payload: unknown): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(channel, payload)
}

const progress = (p: ScanProgress): void => broadcast(IPC.libraryProgress, p)

let loaded: Promise<{ fromCache: boolean }> | null = null
let backgroundStarted = false

/** After showing the cached library, rescans quietly and pushes the fresh result. */
function backgroundRefresh(): void {
  if (backgroundStarted) return
  backgroundStarted = true
  setTimeout(async () => {
    try {
      await library.rescan(() => undefined)
      await library.reconcile()
      await library.healBlocked()
      broadcast(IPC.libraryChanged, await library.snapshot())
    } catch {
      /* the cached library stays on screen */
    }
  }, 1500)
}

export function registerIpc(getSystemInfo: () => SystemInfo): void {
  ipcMain.handle(IPC.libraryGet, async () => {
    loaded ??= library.initialLoad(progress)
    const { fromCache } = await loaded
    if (fromCache) backgroundRefresh()
    return library.snapshot()
  })

  ipcMain.handle(IPC.libraryRescan, async () => {
    await library.rescan(progress)
    await library.reconcile()
    await library.healBlocked()
    return library.snapshot()
  })

  ipcMain.handle(IPC.entryDetails, (_e, id: string) => library.details(id))

  ipcMain.handle(IPC.entryOpenLocation, async (_e, id: string) => {
    const entry = library.getEntry(id)
    if (!entry) return
    if (entry.mainExe) shell.showItemInFolder(entry.mainExe)
    else if (entry.installLocation) await shell.openPath(entry.installLocation)
  })

  ipcMain.handle(IPC.firewallBlock, (_e, id: string) => library.block(id))
  ipcMain.handle(IPC.firewallUnblock, (_e, id: string) => library.unblock(id))
  ipcMain.handle(IPC.firewallUnblockAll, () => library.unblockAll())
  ipcMain.handle(IPC.firewallRemoveOrphan, (_e, entryId: string) => library.unblock(entryId))

  ipcMain.handle(IPC.processRestart, (_e, id: string) => library.restart(id))

  ipcMain.handle(IPC.customAdd, async (event, category: Category) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: category === 'game' ? 'Choose a game to add' : 'Choose a program to add',
      properties: ['openFile'],
      filters: [{ name: 'Programs', extensions: ['exe'] }]
    }
    const res = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
    if (res.canceled || res.filePaths.length === 0) return null
    return library.addCustom(res.filePaths[0], category)
  })

  ipcMain.handle(IPC.customRemove, (_e, id: string) => library.removeCustom(id))

  ipcMain.handle(IPC.systemInfo, () => getSystemInfo())
  ipcMain.handle(IPC.systemRelaunchAdmin, async () => {
    if (!isElevated()) await relaunchAsAdmin()
  })
  ipcMain.handle(IPC.systemOpenFirewall, () => {
    spawn('mmc.exe', ['wf.msc'], { detached: true, stdio: 'ignore' }).unref()
  })

  ipcMain.handle(IPC.settingsGet, async () => (await loadState()).settings)
  ipcMain.handle(IPC.settingsSet, async (_e, patch: Partial<Settings>) => {
    const st = await loadState()
    st.settings = { ...st.settings, ...patch }
    await saveState()
    return st.settings
  })
}
