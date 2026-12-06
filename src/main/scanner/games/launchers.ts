// GOG and Ubisoft Connect games, read from the registry data scan-system.ps1 returns.
import { promises as fs } from 'node:fs'
import { basename } from 'node:path'
import type { ScannedEntry } from '@shared/types'
import { cleanPath } from '../../paths'
import { findExecutables, guessMainExe } from '../executables'

export interface RawGog {
  id?: string
  name?: string
  path: string
  exe?: string
  version?: string
}

export interface RawUbisoft {
  id: string
  path: string
}

async function existsDir(p: string): Promise<boolean> {
  try {
    return (await fs.stat(p)).isDirectory()
  } catch {
    return false
  }
}

export async function scanGog(raw: RawGog[]): Promise<ScannedEntry[]> {
  const out: ScannedEntry[] = []
  for (const g of raw) {
    const installLocation = cleanPath(g.path)
    if (!installLocation || !(await existsDir(installLocation))) continue
    const mainExe = cleanPath(g.exe)
    const name = g.name ?? basename(installLocation)
    out.push({
      id: `gog:${g.id ?? name}`,
      name,
      category: 'game',
      source: 'gog',
      installLocation,
      mainExe,
      scope: 'folder',
      version: g.version,
      iconSource: mainExe
    })
  }
  return out
}

export async function scanUbisoft(raw: RawUbisoft[]): Promise<ScannedEntry[]> {
  const out: ScannedEntry[] = []
  for (const u of raw) {
    const installLocation = cleanPath(u.path)
    if (!installLocation || !(await existsDir(installLocation))) continue
    const name = basename(installLocation)
    const { files } = await findExecutables(installLocation, { maxDepth: 3, maxFiles: 60 })
    const mainExe = await guessMainExe(files, name)
    out.push({
      id: `ubisoft:${u.id}`,
      name,
      category: 'game',
      source: 'ubisoft',
      installLocation,
      mainExe,
      scope: 'folder',
      launchUri: `uplay://launch/${u.id}/0`,
      iconSource: mainExe
    })
  }
  return out
}
