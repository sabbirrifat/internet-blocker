// Xbox app / Microsoft Store games installed into "XboxGames" folders.
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import type { ScannedEntry } from '@shared/types'
import { resolvePackageImage } from '../art'

export interface GameConfig {
  identityName?: string
  version?: string
  name?: string
  publisher?: string
  executable?: string
  storeLogo?: string
  square150?: string
  square480?: string
  splash?: string
}

const attr = (tag: string | undefined, name: string): string | undefined => {
  if (!tag) return undefined
  const m = tag.match(new RegExp(`\\b${name}="([^"]*)"`, 'i'))
  return m?.[1] || undefined
}

/** Reads the parts of MicrosoftGame.config we need, without a full XML parser. */
export function parseGameConfig(xml: string): GameConfig {
  const identity = xml.match(/<Identity\b[^>]*>/i)?.[0]
  const exeTag = xml.match(/<Executable\b[^>]*>/i)?.[0]
  const visuals = xml.match(/<ShellVisuals\b[^>]*>/i)?.[0]
  return {
    identityName: attr(identity, 'Name'),
    version: attr(identity, 'Version'),
    name: attr(exeTag, 'OverrideDisplayName') ?? attr(visuals, 'DefaultDisplayName'),
    publisher: attr(visuals, 'PublisherDisplayName'),
    executable: attr(exeTag, 'Name'),
    storeLogo: attr(visuals, 'StoreLogo'),
    square150: attr(visuals, 'Square150x150Logo'),
    square480: attr(visuals, 'Square480x480Logo'),
    splash: attr(visuals, 'SplashScreenImage')
  }
}

export async function findGameConfig(content: string): Promise<string | undefined> {
  try {
    const names = await fs.readdir(content)
    const hit = names.find((n) => n.toLowerCase() === 'microsoftgame.config')
    return hit ? join(content, hit) : undefined
  } catch {
    return undefined
  }
}

/** Artwork for a packaged game: square logo as the poster, splash screen as the wide hero image. */
export async function gameArt(content: string, cfg: GameConfig): Promise<{ icon?: string; cover?: string; hero?: string }> {
  const icon = await resolvePackageImage(content, cfg.square150 ?? cfg.storeLogo)
  const cover = (await resolvePackageImage(content, cfg.square480)) ?? icon
  const hero = await resolvePackageImage(content, cfg.splash)
  return { icon, cover, hero }
}

async function gamingRoots(): Promise<string[]> {
  const roots: string[] = []
  for (let c = 67; c <= 90; c++) {
    const drive = `${String.fromCharCode(c)}:\\`
    // A .GamingRoot file names the folder the Xbox app installs into ("XboxGames" by default).
    let folder = 'XboxGames'
    try {
      const buf = await fs.readFile(join(drive, '.GamingRoot'))
      if (buf.length > 8) {
        const name = buf.subarray(8).toString('utf16le').replace(/\0.*$/s, '').trim()
        if (name) folder = name
      }
    } catch {
      /* no marker file */
    }
    const root = join(drive, folder)
    try {
      if ((await fs.stat(root)).isDirectory()) roots.push(root)
    } catch {
      /* not there */
    }
  }
  return roots
}

export async function scanXboxFolders(): Promise<ScannedEntry[]> {
  const out: ScannedEntry[] = []
  for (const root of await gamingRoots()) {
    let dirs: string[]
    try {
      dirs = await fs.readdir(root)
    } catch {
      continue
    }
    for (const d of dirs) {
      const content = join(root, d, 'Content')
      const cfgPath = await findGameConfig(content)
      if (!cfgPath) continue
      let cfg: GameConfig
      try {
        cfg = parseGameConfig(await fs.readFile(cfgPath, 'utf8'))
      } catch {
        continue
      }
      const name = cfg.name ?? d
      const art = await gameArt(content, cfg)
      out.push({
        id: `xbox:${cfg.identityName ?? d}`,
        name,
        category: 'game',
        source: 'xbox',
        publisher: cfg.publisher,
        version: cfg.version,
        installLocation: content,
        // The exe may not exist yet (download still running); a rule for its path works once it does.
        mainExe: cfg.executable ? join(content, cfg.executable) : undefined,
        scope: 'folder',
        iconSource: art.icon,
        coverPath: art.cover,
        heroPath: art.hero
      })
    }
  }
  return out
}
