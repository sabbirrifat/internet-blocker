import type { ScanProgress, ScannedEntry } from '@shared/types'
import { runScript } from '../powershell'
import { fromAppx, type RawAppx } from './appx'
import { scanEpic } from './games/epic'
import { scanGog, scanUbisoft, type RawGog, type RawUbisoft } from './games/launchers'
import { scanSteam } from './games/steam'
import { scanXboxFolders } from './games/xbox'
import { mergeEntries } from './merge'
import { fromGameBar, fromUninstall, type RawGameBar, type RawUninstall } from './registry'
import { scanStartMenu } from './startMenu'

interface SystemScan {
  uninstall?: RawUninstall[] | RawUninstall | null
  gamebar?: RawGameBar[] | RawGameBar | null
  gog?: RawGog[] | RawGog | null
  ubisoft?: RawUbisoft[] | RawUbisoft | null
  steamPath?: string | null
}

/** PowerShell 5.1 turns one-element arrays into objects; this undoes it. */
const list = <T>(v: T[] | T | null | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v])

export async function scanLibrary(onProgress: (p: ScanProgress) => void): Promise<ScannedEntry[]> {
  let apps = 0
  let games = 0
  const report = (phase: string, found: ScannedEntry[] = []): void => {
    for (const e of found) {
      if (e.isSystem) continue
      if (e.category === 'game') games++
      else apps++
    }
    onProgress({ phase, apps, games, done: false })
  }

  report('Reading installed programs')
  const systemPromise = runScript<SystemScan>('scan-system.ps1', { timeoutMs: 90_000 })
  type AppxScan = { apps?: RawAppx[] | RawAppx | null }
  const appxPromise = runScript<AppxScan>('scan-appx.ps1', { timeoutMs: 90_000 }).catch((): AppxScan => ({ apps: [] }))

  const system = await systemPromise
  const steamPromise = scanSteam(system.steamPath ?? undefined).then((r) => {
    report('Found your Steam library', r.entries)
    return r
  })
  const epicPromise = scanEpic().then((r) => {
    report('Checked Epic Games', r)
    return r
  })
  const gogPromise = scanGog(list(system.gog)).then((r) => {
    report('Checked GOG', r)
    return r
  })
  const ubiPromise = scanUbisoft(list(system.ubisoft)).then((r) => {
    report('Checked Ubisoft Connect', r)
    return r
  })
  const xboxPromise = scanXboxFolders().then((r) => {
    report('Checked Xbox games', r)
    return r
  })
  const registryPromise = fromUninstall(list(system.uninstall)).then((r) => {
    report('Read installed programs', r)
    return r
  })
  const appxEntriesPromise = appxPromise.then(async (a) => {
    const r = await fromAppx(list(a.apps))
    report('Looked at Microsoft Store apps', r)
    return r
  })
  const shortcutsPromise = scanStartMenu().then((r) => {
    onProgress({ phase: 'Matched Start menu shortcuts', apps, games, done: false })
    return r
  })

  const [steam, epic, gog, ubisoft, xbox, registry, appx, shortcuts] = await Promise.all([
    steamPromise,
    epicPromise,
    gogPromise,
    ubiPromise,
    xboxPromise,
    registryPromise,
    appxEntriesPromise,
    shortcutsPromise
  ])

  const gamebar = list(system.gamebar)
    .map(fromGameBar)
    .filter((e): e is ScannedEntry => e !== null)

  const merged = mergeEntries({
    launcher: [...steam.entries, ...epic, ...gog, ...ubisoft],
    appx,
    xboxFolders: xbox,
    registry,
    gamebar,
    shortcuts,
    libraryRoots: steam.libraryRoots
  })

  const visible = merged.filter((e) => !e.isSystem)
  onProgress({
    phase: 'Done',
    apps: visible.filter((e) => e.category === 'app').length,
    games: visible.filter((e) => e.category === 'game').length,
    done: true
  })
  return merged
}
