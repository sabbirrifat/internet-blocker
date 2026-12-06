import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { basename, dirname } from 'node:path'
import type { ScannedEntry } from '@shared/types'
import { isSafeInstallFolder, protectedReason } from '../firewall/safety'
import { cleanPath, exeFromCommand } from '../paths'
import { gamePublisherSource, isSystemish, parseInstallDate } from './classify'
import { findExecutables, guessMainExe } from './executables'

export interface RawUninstall {
  hive: string
  key: string
  name: string
  version?: string | null
  publisher?: string | null
  installLocation?: string | null
  displayIcon?: string | null
  installDate?: string | null
  estimatedSize?: number | null
  systemComponent?: boolean
  parentKeyName?: string | null
  releaseType?: string | null
  uninstallString?: string | null
}

export interface RawGameBar {
  exe: string
  productName?: string | null
  description?: string | null
  company?: string | null
  version?: string | null
}

async function isFile(p: string | undefined): Promise<boolean> {
  if (!p) return false
  try {
    return (await fs.stat(p)).isFile()
  } catch {
    return false
  }
}

async function isDir(p: string | undefined): Promise<boolean> {
  if (!p) return false
  try {
    return (await fs.stat(p)).isDirectory()
  } catch {
    return false
  }
}

const UNINSTALLER = /unins|uninst|setup|installer|update/i

/** Installer caches: they hold setup programs, not the installed app. */
export const JUNK_FOLDER = /\\(package cache|installshield installation information|\$patchcache\$|installer)(\\|$)/i

export async function fromUninstall(raw: RawUninstall[]): Promise<ScannedEntry[]> {
  const out: ScannedEntry[] = []
  await Promise.all(
    raw.map(async (r) => {
      if (r.parentKeyName) return
      if (r.releaseType && /update|hotfix|service pack/i.test(r.releaseType)) return

      const icon = cleanPath(r.displayIcon ?? undefined)
      let installLocation = cleanPath(r.installLocation ?? undefined)
      if (
        installLocation &&
        (!isSafeInstallFolder(installLocation) || JUNK_FOLDER.test(installLocation) || !(await isDir(installLocation)))
      )
        installLocation = undefined

      let mainExe: string | undefined
      if (
        icon &&
        icon.toLowerCase().endsWith('.exe') &&
        !protectedReason(icon) &&
        !JUNK_FOLDER.test(icon) &&
        !UNINSTALLER.test(basename(icon)) &&
        (await isFile(icon))
      )
        mainExe = icon

      if (!installLocation && mainExe && isSafeInstallFolder(dirname(mainExe))) installLocation = dirname(mainExe)
      if (!installLocation) {
        const uninstaller = exeFromCommand(r.uninstallString ?? undefined)
        if (uninstaller && !protectedReason(uninstaller) && !JUNK_FOLDER.test(uninstaller)) {
          const dir = dirname(uninstaller)
          if (isSafeInstallFolder(dir) && (await isDir(dir))) installLocation = dir
        }
      }
      if (!installLocation && !mainExe) return // nothing we could ever block

      if (!mainExe && installLocation) {
        const { files } = await findExecutables(installLocation, { maxDepth: 2, maxFiles: 40 })
        mainExe = await guessMainExe(files, r.name)
      }

      const publisher = r.publisher ?? undefined
      const gameSource = gamePublisherSource(r.name, publisher)
      out.push({
        id: `reg:${r.hive}:${r.key}`,
        name: r.name,
        category: gameSource ? 'game' : 'app',
        source: gameSource ?? 'registry',
        publisher,
        version: r.version ?? undefined,
        installLocation,
        mainExe,
        scope: installLocation ? 'folder' : 'exe',
        sizeBytes: r.estimatedSize ? r.estimatedSize * 1024 : undefined,
        installDate: parseInstallDate(r.installDate),
        isSystem: !!r.systemComponent || isSystemish(r.name, publisher),
        iconSource: icon && (await isFile(icon)) ? icon : mainExe
      })
    })
  )
  return out
}

export function fromGameBar(r: RawGameBar): ScannedEntry | null {
  const exe = cleanPath(r.exe)
  if (!exe || protectedReason(exe)) return null
  const dir = dirname(exe)
  const name = r.productName || r.description || basename(exe, '.exe')
  const folderOk = isSafeInstallFolder(dir)
  return {
    id: `gamebar:${createHash('sha1').update(exe.toLowerCase()).digest('hex').slice(0, 16)}`,
    name,
    category: 'game',
    source: 'gamebar',
    publisher: r.company ?? undefined,
    version: r.version ?? undefined,
    installLocation: folderOk ? dir : undefined,
    mainExe: exe,
    scope: folderOk ? 'folder' : 'exe',
    iconSource: exe
  }
}
