import { join } from 'node:path'
import { promises as fs } from 'node:fs'
import type { ScannedEntry } from '@shared/types'
import { resolvePackageImage } from './art'
import { looksLikeGame } from './classify'
import { gameArt, parseGameConfig } from './games/xbox'

export interface RawAppx {
  name: string
  packageFamilyName: string
  installLocation: string
  version?: string | null
  publisher?: string | null
  aumid: string
  sid?: string | null
  executable?: string | null
  logo?: string | null
  square44?: string | null
  square150?: string | null
  isGame: boolean
  gameConfig?: string | null
  signatureKind?: string | null
  installDate?: string | null
}

export async function fromAppx(raw: RawAppx[]): Promise<ScannedEntry[]> {
  return Promise.all(
    raw.map(async (a): Promise<ScannedEntry> => {
      const loc = a.installLocation
      let icon = await resolvePackageImage(loc, a.square44 ?? a.logo ?? a.square150)
      let cover: string | undefined
      let hero: string | undefined
      let publisher = a.publisher ?? undefined
      if (a.isGame && a.gameConfig) {
        try {
          const cfg = parseGameConfig(await fs.readFile(a.gameConfig, 'utf8'))
          const art = await gameArt(loc, cfg)
          icon = art.icon ?? icon
          cover = art.cover
          hero = art.hero
          publisher = cfg.publisher ?? publisher
        } catch {
          /* keep manifest art */
        }
      }
      const isGame = a.isGame || looksLikeGame(a.name)
      return {
        id: `appx:${a.packageFamilyName}`,
        name: a.name,
        category: isGame ? 'game' : 'app',
        source: a.isGame ? 'xbox' : 'store',
        publisher,
        version: a.version ?? undefined,
        installLocation: loc,
        mainExe: a.executable ? join(loc, a.executable) : undefined,
        scope: 'folder',
        installDate: a.installDate ?? undefined,
        packageFamilyName: a.packageFamilyName,
        packageSid: a.sid ?? undefined,
        aumid: a.aumid,
        iconSource: icon,
        coverPath: cover,
        heroPath: hero
      }
    })
  )
}
