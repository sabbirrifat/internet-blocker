import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import type { ScannedEntry } from '@shared/types'
import { cleanPath } from '../../paths'
import { findSteamArt } from '../art'
import { isSteamNonGame } from '../classify'
import { findExecutables, guessMainExe } from '../executables'
import { parseVdf, vdfObject, vdfString, type VdfObject } from '../vdf'

export interface SteamScan {
  entries: ScannedEntry[]
  /** `<library>\steamapps\common` folders, used to recognise games installed outside Steam's own list. */
  libraryRoots: string[]
}

async function readText(p: string): Promise<string | null> {
  try {
    return await fs.readFile(p, 'utf8')
  } catch {
    return null
  }
}

export function libraryPaths(vdfText: string): string[] {
  const root = parseVdf(vdfText)
  const folders = vdfObject(root, 'libraryfolders') ?? vdfObject(root, 'LibraryFolders')
  if (!folders) return []
  const out: string[] = []
  for (const value of Object.values(folders)) {
    if (typeof value === 'string') {
      if (/^[a-z]:/i.test(value)) out.push(value)
    } else {
      const p = vdfString(value as VdfObject, 'path')
      if (p) out.push(p)
    }
  }
  return out
}

export interface AppManifest {
  appId: string
  name: string
  installDir: string
  sizeOnDisk?: number
  lastUpdated?: number
}

export function parseAppManifest(text: string): AppManifest | null {
  const state = vdfObject(parseVdf(text), 'AppState')
  if (!state) return null
  const appId = vdfString(state, 'appid')
  const name = vdfString(state, 'name')
  const installDir = vdfString(state, 'installdir')
  if (!appId || !name || !installDir) return null
  const size = Number(vdfString(state, 'SizeOnDisk'))
  const updated = Number(vdfString(state, 'LastUpdated'))
  return {
    appId,
    name,
    installDir,
    sizeOnDisk: Number.isFinite(size) && size > 0 ? size : undefined,
    lastUpdated: Number.isFinite(updated) && updated > 0 ? updated : undefined
  }
}

export async function scanSteam(rawSteamPath: string | undefined): Promise<SteamScan> {
  const steamPath = cleanPath(rawSteamPath)
  if (!steamPath) return { entries: [], libraryRoots: [] }

  const libraries = new Map<string, string>()
  libraries.set(steamPath.toLowerCase(), steamPath)
  for (const vdf of [join(steamPath, 'steamapps', 'libraryfolders.vdf'), join(steamPath, 'config', 'libraryfolders.vdf')]) {
    const text = await readText(vdf)
    if (!text) continue
    for (const p of libraryPaths(text)) {
      const clean = cleanPath(p)
      if (clean) libraries.set(clean.toLowerCase(), clean)
    }
  }

  const entries: ScannedEntry[] = []
  const libraryRoots: string[] = []
  const seen = new Set<string>()

  for (const lib of libraries.values()) {
    const steamapps = join(lib, 'steamapps')
    let names: string[]
    try {
      names = await fs.readdir(steamapps)
    } catch {
      continue
    }
    libraryRoots.push(join(steamapps, 'common'))
    for (const file of names) {
      if (!/^appmanifest_\d+\.acf$/i.test(file)) continue
      const text = await readText(join(steamapps, file))
      const m = text ? parseAppManifest(text) : null
      if (!m || seen.has(m.appId) || isSteamNonGame(m.appId, m.name)) continue
      const installLocation = join(steamapps, 'common', m.installDir)
      try {
        await fs.access(installLocation)
      } catch {
        continue
      }
      seen.add(m.appId)
      const { files } = await findExecutables(installLocation, { maxDepth: 3, maxFiles: 80 })
      const mainExe = await guessMainExe(files, m.name)
      const art = await findSteamArt(steamPath, m.appId)
      entries.push({
        id: `steam:${m.appId}`,
        name: m.name,
        category: 'game',
        source: 'steam',
        installLocation,
        mainExe,
        scope: 'folder',
        sizeBytes: m.sizeOnDisk,
        installDate: m.lastUpdated ? new Date(m.lastUpdated * 1000).toISOString().slice(0, 10) : undefined,
        launchUri: `steam://rungameid/${m.appId}`,
        steamAppId: m.appId,
        iconSource: mainExe,
        coverPath: art.cover,
        heroPath: art.hero ?? art.header
      })
    }
  }
  return { entries, libraryRoots }
}
