import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type { InternetBlockerApi, LibrarySnapshot, ScanProgress } from '@shared/types'

function subscribe<T>(channel: string, callback: (payload: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, payload: T): void => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

const api: InternetBlockerApi = {
  library: {
    get: () => ipcRenderer.invoke(IPC.libraryGet),
    rescan: () => ipcRenderer.invoke(IPC.libraryRescan),
    onProgress: (cb) => subscribe<ScanProgress>(IPC.libraryProgress, cb),
    onChanged: (cb) => subscribe<LibrarySnapshot>(IPC.libraryChanged, cb)
  },
  entry: {
    details: (id) => ipcRenderer.invoke(IPC.entryDetails, id),
    openLocation: (id) => ipcRenderer.invoke(IPC.entryOpenLocation, id)
  },
  firewall: {
    block: (id) => ipcRenderer.invoke(IPC.firewallBlock, id),
    unblock: (id) => ipcRenderer.invoke(IPC.firewallUnblock, id),
    unblockAll: () => ipcRenderer.invoke(IPC.firewallUnblockAll),
    removeOrphan: (entryId) => ipcRenderer.invoke(IPC.firewallRemoveOrphan, entryId)
  },
  process: {
    restart: (id) => ipcRenderer.invoke(IPC.processRestart, id)
  },
  custom: {
    add: (category) => ipcRenderer.invoke(IPC.customAdd, category),
    remove: (id) => ipcRenderer.invoke(IPC.customRemove, id)
  },
  system: {
    info: () => ipcRenderer.invoke(IPC.systemInfo),
    relaunchAsAdmin: () => ipcRenderer.invoke(IPC.systemRelaunchAdmin),
    openFirewall: () => ipcRenderer.invoke(IPC.systemOpenFirewall),
    getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
    setSettings: (patch) => ipcRenderer.invoke(IPC.settingsSet, patch)
  }
}

contextBridge.exposeInMainWorld('api', api)
