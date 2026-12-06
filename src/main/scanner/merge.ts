// Combines every source into one list without duplicates. Pure (no I/O), so it is unit-tested.
import { createHash } from 'node:crypto'
import { dirname } from 'node:path'
import type { ScannedEntry } from '@shared/types'
import { isSafeInstallFolder } from '../firewall/safety'
import { isInside, pathKey } from '../paths'
import { isLauncherLike } from './classify'

export interface ShortcutInfo {
  name: string
  target: string
}

export interface MergeInput {
  /** Steam, Epic, GOG, Ubisoft games: the most reliable data, added first. */
  launcher: ScannedEntry[]
  appx: ScannedEntry[]
  xboxFolders: ScannedEntry[]
  registry: ScannedEntry[]
  gamebar: ScannedEntry[]
  shortcuts: ShortcutInfo[]
  /** `steamapps\common` folders and similar: anything inside is a game. */
  libraryRoots: string[]
}

const FILL_KEYS: (keyof ScannedEntry)[] = [
  'publisher',
  'version',
  'sizeBytes',
  'installDate',
  'mainExe',
  'iconSource',
  'coverPath',
  'heroPath',
  'packageSid',
  'packageFamilyName',
  'aumid',
  'launchUri'
]

function fill(target: ScannedEntry, from: ScannedEntry): void {
  for (const k of FILL_KEYS) {
    if (target[k] === undefined && from[k] !== undefined) (target as unknown as Record<string, unknown>)[k] = from[k]
  }
}

/** The entry whose install folder most specifically contains `path`. */
export function findOwner(path: string, entries: ScannedEntry[]): ScannedEntry | undefined {
  let best: ScannedEntry | undefined
  for (const e of entries) {
    if (!e.installLocation || !isInside(path, e.installLocation)) continue
    if (!best || e.installLocation.length > (best.installLocation?.length ?? 0)) best = e
  }
  return best
}

const simplify = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export function mergeEntries(input: MergeInput): ScannedEntry[] {
  const result: ScannedEntry[] = []
  const byLocation = new Map<string, ScannedEntry>()
  const byExe = new Map<string, ScannedEntry>()

  const add = (e: ScannedEntry): boolean => {
    const locKey = e.installLocation ? pathKey(e.installLocation) : undefined
    const exeKey = !e.installLocation && e.mainExe ? pathKey(e.mainExe) : undefined
    const existing = (locKey && byLocation.get(locKey)) || (exeKey && byExe.get(exeKey))
    if (existing) {
      fill(existing, e)
      return false
    }
    result.push(e)
    if (locKey) byLocation.set(locKey, e)
    if (exeKey) byExe.set(exeKey, e)
    return true
  }

  const inLibrary = (p: string | undefined): boolean => !!p && input.libraryRoots.some((r) => isInside(p, r))

  // 1. Launcher games.
  input.launcher.forEach(add)
  const games = (): ScannedEntry[] => result.filter((e) => e.category === 'game')

  // 2. Store apps, then Xbox folders (merged into their registered package when it exists).
  input.appx.forEach(add)
  input.xboxFolders.forEach(add)

  // 3. Uninstall entries. Steam/EA/etc. write their own uninstall entries for games we already have.
  for (const r of input.registry) {
    const where = r.installLocation ?? r.mainExe
    if (where) {
      const owner = findOwner(where, games())
      if (owner && owner.source !== 'registry') {
        if (!owner.publisher && r.publisher) owner.publisher = r.publisher
        fill(owner, { ...r, iconSource: undefined })
        continue
      }
    }
    if (inLibrary(r.installLocation)) r.category = 'game'
    add(r)
  }

  // 4. Games Game Bar recognised: upgrade a matching app to a game, or add it.
  for (const g of input.gamebar) {
    const owner = g.mainExe ? findOwner(g.mainExe, result) : undefined
    if (owner) {
      if (owner.category === 'app' && !isLauncherLike(owner.name)) owner.category = 'game'
      // Game Bar saw this exe running as the game, so it is the real main exe.
      if (owner.category === 'game' && owner.source !== 'steam') owner.mainExe = g.mainExe
      continue
    }
    add(g)
  }

  // 5. Start-menu shortcuts: fill in main exes, then add programs nothing else knew about.
  for (const s of input.shortcuts) {
    const owner = findOwner(s.target, result)
    if (owner) {
      const a = simplify(s.name)
      const b = simplify(owner.name)
      const nameMatch = a.length > 1 && b.length > 1 && (a.includes(b) || b.includes(a))
      // A shortcut named like the program is what the user actually launches.
      if (!owner.mainExe || (nameMatch && owner.source !== 'steam')) owner.mainExe = s.target
      if (!owner.iconSource || nameMatch) owner.iconSource = owner.source === 'store' ? owner.iconSource ?? s.target : s.target
      continue
    }
    const dir = dirname(s.target)
    const folderOk = isSafeInstallFolder(dir)
    add({
      id: `lnk:${createHash('sha1').update(s.target.toLowerCase()).digest('hex').slice(0, 16)}`,
      name: s.name,
      category: inLibrary(s.target) ? 'game' : 'app',
      source: 'startmenu',
      installLocation: folderOk ? dir : undefined,
      mainExe: s.target,
      scope: folderOk ? 'folder' : 'exe',
      iconSource: s.target
    })
  }

  return result
}

/** Install folders of other games nested inside `entry`'s folder (excluded when blocking it). */
export function nestedGameFolders(entry: ScannedEntry, all: ScannedEntry[]): string[] {
  if (!entry.installLocation) return []
  const root = entry.installLocation
  return all
    .filter((e) => e.id !== entry.id && e.category === 'game' && e.installLocation)
    .map((e) => e.installLocation!)
    .filter((loc) => isInside(loc, root) && pathKey(loc) !== pathKey(root))
}
