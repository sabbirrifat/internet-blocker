import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import type { ScannedEntry } from '@shared/types'
import { cleanPath } from '../../paths'

interface EpicManifest {
  DisplayName?: string
  InstallLocation?: string
  LaunchExecutable?: string
  AppName?: string
  MainGameAppName?: string
  CatalogNamespace?: string
  CatalogItemId?: string
  InstallSize?: number
  AppVersionString?: string
  bIsIncompleteInstall?: boolean
  AppCategories?: string[]
}

export async function scanEpic(): Promise<ScannedEntry[]> {
  const dir = join(process.env.ProgramData ?? 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests')
  let files: string[]
  try {
    files = (await fs.readdir(dir)).filter((f) => f.toLowerCase().endsWith('.item'))
  } catch {
    return []
  }
  const out: ScannedEntry[] = []
  for (const file of files) {
    let m: EpicManifest
    try {
      m = JSON.parse(await fs.readFile(join(dir, file), 'utf8')) as EpicManifest
    } catch {
      continue
    }
    if (!m.AppName || !m.DisplayName || m.bIsIncompleteInstall) continue
    if (m.MainGameAppName && m.MainGameAppName !== m.AppName) continue // DLC
    const installLocation = cleanPath(m.InstallLocation)
    if (!installLocation) continue
    try {
      await fs.access(installLocation)
    } catch {
      continue
    }
    const isGame = !m.AppCategories || m.AppCategories.some((c) => /games/i.test(c))
    const mainExe = m.LaunchExecutable ? join(installLocation, m.LaunchExecutable) : undefined
    out.push({
      id: `epic:${m.AppName}`,
      name: m.DisplayName,
      category: isGame ? 'game' : 'app',
      source: 'epic',
      installLocation,
      mainExe,
      scope: 'folder',
      version: m.AppVersionString,
      sizeBytes: m.InstallSize,
      launchUri:
        m.CatalogNamespace && m.CatalogItemId
          ? `com.epicgames.launcher://apps/${m.CatalogNamespace}%3A${m.CatalogItemId}%3A${m.AppName}?action=launch&silent=true`
          : undefined,
      iconSource: mainExe
    })
  }
  return out
}
