import { create } from 'zustand'
import { toast } from 'sonner'
import type { ActionResult, Category, LibraryEntry, LibrarySnapshot, ScanProgress, Settings, SystemInfo } from '@shared/types'
import { api } from '../lib/api'
import { displayName } from '../lib/utils'

type Pending = 'block' | 'unblock' | 'restart' | 'remove'

interface LibraryState {
  snapshot: LibrarySnapshot | null
  status: 'loading' | 'ready' | 'error'
  error: string | null
  scanning: boolean
  progress: ScanProgress | null
  system: SystemInfo | null
  settings: Settings
  pending: Record<string, Pending>
  /** Bumped after every block/unblock so open details pages refetch. */
  revision: number

  init: () => Promise<void>
  rescan: () => Promise<void>
  setBlocked: (id: string, block: boolean) => Promise<ActionResult>
  unblockAll: () => Promise<void>
  removeOrphan: (entryId: string) => Promise<void>
  restart: (id: string) => Promise<void>
  addCustom: (category: Category) => Promise<LibraryEntry | null>
  removeCustom: (id: string) => Promise<boolean>
  setSettings: (patch: Partial<Settings>) => Promise<void>
  relaunchAsAdmin: () => Promise<void>
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e))

let subscribed = false

function adminAction(message: string): { label: string; onClick: () => void } | undefined {
  return /administrator/i.test(message)
    ? { label: 'Restart as admin', onClick: () => void useLibrary.getState().relaunchAsAdmin() }
    : undefined
}

export const useLibrary = create<LibraryState>((set, get) => ({
  snapshot: null,
  status: 'loading',
  error: null,
  scanning: false,
  progress: null,
  system: null,
  settings: { showSystem: false },
  pending: {},
  revision: 0,

  init: async () => {
    if (!subscribed) {
      subscribed = true
      api.library.onProgress((progress) => set({ progress }))
      api.library.onChanged((snapshot) => set({ snapshot, revision: get().revision + 1 }))
    }
    set({ status: 'loading', error: null })
    try {
      const [system, settings] = await Promise.all([api.system.info(), api.system.getSettings()])
      set({ system, settings })
      if (system.mica) document.documentElement.classList.add('mica')
      const snapshot = await api.library.get()
      set({ snapshot, status: 'ready', progress: null })
    } catch (e) {
      set({ status: 'error', error: errorText(e) })
    }
  },

  rescan: async () => {
    if (get().scanning) return
    set({ scanning: true })
    try {
      const snapshot = await api.library.rescan()
      set({ snapshot, revision: get().revision + 1 })
      const apps = snapshot.entries.filter((e) => e.category === 'app' && !e.isSystem).length
      const games = snapshot.entries.filter((e) => e.category === 'game').length
      toast.success('Library refreshed', { description: `${apps} apps and ${games} games found.` })
    } catch (e) {
      toast.error('Scan failed', { description: errorText(e) })
    } finally {
      set({ scanning: false, progress: null })
    }
  },

  setBlocked: async (id, block) => {
    const entry = get().snapshot?.entries.find((e) => e.id === id)
    const name = entry ? displayName(entry) : 'Program'
    set((s) => ({ pending: { ...s.pending, [id]: block ? 'block' : 'unblock' } }))
    let res: ActionResult
    try {
      res = block ? await api.firewall.block(id) : await api.firewall.unblock(id)
    } catch (e) {
      res = { ok: false, error: errorText(e) }
    }
    set((s) => {
      const pending = { ...s.pending }
      delete pending[id]
      if (!res.ok || !s.snapshot) return { pending }
      const blocked = { ...s.snapshot.blocked }
      if (block) blocked[id] = { blockedAt: new Date().toISOString(), ruleCount: res.ruleCount ?? 0 }
      else delete blocked[id]
      const orphans = block ? s.snapshot.orphans : s.snapshot.orphans.filter((o) => o.entryId !== id)
      return { pending, snapshot: { ...s.snapshot, blocked, orphans }, revision: s.revision + 1 }
    })
    if (res.ok) {
      const running = res.running?.length ?? 0
      if (block) {
        toast.success(`${name} is now offline`, {
          description:
            running > 0
              ? `It is running — restart it to drop connections it already opened.`
              : `${res.ruleCount ?? 0} firewall rules added.`,
          action: running > 0 ? { label: 'Restart', onClick: () => void get().restart(id) } : undefined
        })
      } else {
        toast.success(`${name} is back online`, { description: 'Internet access restored.' })
      }
    } else {
      toast.error(block ? `Couldn't block ${name}` : `Couldn't unblock ${name}`, {
        description: res.error,
        action: adminAction(res.error)
      })
    }
    return res
  },

  unblockAll: async () => {
    const res = await api.firewall.unblockAll().catch((e): ActionResult => ({ ok: false, error: errorText(e) }))
    if (res.ok) {
      set((s) => ({
        snapshot: s.snapshot ? { ...s.snapshot, blocked: {}, orphans: [] } : s.snapshot,
        revision: s.revision + 1
      }))
      toast.success('Everything is back online', { description: 'All Internet Blocker rules were removed.' })
    } else toast.error("Couldn't unblock everything", { description: res.error, action: adminAction(res.error) })
  },

  removeOrphan: async (entryId) => {
    const res = await api.firewall.removeOrphan(entryId).catch((e): ActionResult => ({ ok: false, error: errorText(e) }))
    if (res.ok) {
      set((s) => {
        if (!s.snapshot) return {}
        const blocked = { ...s.snapshot.blocked }
        delete blocked[entryId]
        return { snapshot: { ...s.snapshot, blocked, orphans: s.snapshot.orphans.filter((o) => o.entryId !== entryId) } }
      })
      toast.success('Rules removed')
    } else toast.error("Couldn't remove the rules", { description: res.error, action: adminAction(res.error) })
  },

  restart: async (id) => {
    set((s) => ({ pending: { ...s.pending, [id]: 'restart' } }))
    const res = await api.process.restart(id).catch((e): ActionResult => ({ ok: false, error: errorText(e) }))
    set((s) => {
      const pending = { ...s.pending }
      delete pending[id]
      return { pending, revision: s.revision + 1 }
    })
    if (res.ok) toast.success(res.message ?? 'Restarted')
    else toast.error("Couldn't restart it", { description: res.error })
  },

  addCustom: async (category) => {
    try {
      const entry = await api.custom.add(category)
      if (!entry) return null
      set((s) => {
        if (!s.snapshot || s.snapshot.entries.some((e) => e.id === entry.id)) return {}
        return { snapshot: { ...s.snapshot, entries: [...s.snapshot.entries, entry] } }
      })
      toast.success(`${displayName(entry)} added`, { description: 'You can block it from its page.' })
      return entry
    } catch (e) {
      toast.error("Couldn't add that program", { description: errorText(e) })
      return null
    }
  },

  removeCustom: async (id) => {
    try {
      await api.custom.remove(id)
      set((s) => {
        if (!s.snapshot) return {}
        const blocked = { ...s.snapshot.blocked }
        delete blocked[id]
        return { snapshot: { ...s.snapshot, blocked, entries: s.snapshot.entries.filter((e) => e.id !== id) } }
      })
      toast.success('Removed from your library')
      return true
    } catch (e) {
      toast.error("Couldn't remove it", { description: errorText(e), action: adminAction(errorText(e)) })
      return false
    }
  },

  setSettings: async (patch) => {
    const settings = await api.system.setSettings(patch)
    set({ settings })
  },

  relaunchAsAdmin: async () => {
    toast.message('Asking Windows for administrator rights…')
    await api.system.relaunchAsAdmin()
  }
}))

/** Entries the user wants to see (runtimes and drivers only when asked for). */
export function visibleEntries(snapshot: LibrarySnapshot | null, settings: Settings): LibraryEntry[] {
  if (!snapshot) return []
  return snapshot.entries.filter((e) => settings.showSystem || !e.isSystem)
}
