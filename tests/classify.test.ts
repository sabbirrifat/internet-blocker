import { describe, expect, it } from 'vitest'
import {
  gamePublisherSource,
  isLauncherLike,
  isSteamNonGame,
  isSystemish,
  looksLikeGame,
  parseInstallDate
} from '../src/main/scanner/classify'

describe('isSystemish', () => {
  it('flags runtimes, redistributables, drivers and SDKs', () => {
    for (const name of [
      'Microsoft Visual C++ 2015-2022 Redistributable (x64) - 14.38.33130',
      'Microsoft .NET Runtime - 8.0.4 (x64)',
      'Microsoft Windows Desktop Runtime - 8.0.4 (x64)',
      'Windows Software Development Kit - Windows 10.0.22621.2428',
      'NVIDIA Graphics Driver 551.86',
      'Microsoft Edge WebView2 Runtime',
      'Update for Windows 10 for x64-based Systems (KB5001716)',
      'Python 3.12.2 Standard Library (64-bit)',
      'Python 3.12.2 Core Interpreter (64-bit)',
      'Python 3.12.2 pip Bootstrap (64-bit)',
      'Python Launcher'
    ]) {
      expect(isSystemish(name), name).toBe(true)
    }
  })

  it('flags Microsoft tool and component packages by publisher', () => {
    expect(isSystemish('Windows SDK AddOn Tools', 'Microsoft Corporation')).toBe(true)
    expect(isSystemish('Some Tools', 'Contoso')).toBe(false)
  })

  it('keeps real apps', () => {
    for (const name of ['Google Chrome', 'Discord', 'Spotify', 'Visual Studio Code', 'Python 3.12.2 (64-bit)', 'Steam']) {
      expect(isSystemish(name, 'Someone'), name).toBe(false)
    }
  })
})

describe('game publishers and launchers', () => {
  it('recognises games by publisher', () => {
    expect(gamePublisherSource('VALORANT', 'Riot Games, Inc')).toBe('riot')
    expect(gamePublisherSource('Diablo IV', 'Blizzard Entertainment')).toBe('battlenet')
    expect(gamePublisherSource('Apex Legends', 'Electronic Arts')).toBe('ea')
    expect(gamePublisherSource('Grand Theft Auto V', 'Rockstar Games')).toBe('rockstar')
    expect(gamePublisherSource('Elden Ring', 'FromSoftware')).toBe('registry')
  })

  it('keeps publisher launchers and tools as apps', () => {
    expect(gamePublisherSource('Riot Client', 'Riot Games, Inc')).toBeNull()
    expect(gamePublisherSource('Riot Vanguard', 'Riot Games, Inc')).toBeNull()
    expect(gamePublisherSource('Battle.net', 'Blizzard Entertainment')).toBeNull()
    expect(gamePublisherSource('EA app', 'Electronic Arts')).toBeNull()
    expect(gamePublisherSource('Ubisoft Connect', 'Ubisoft')).toBeNull()
    expect(gamePublisherSource('Rockstar Games Launcher', 'Rockstar Games')).toBeNull()
  })

  it('needs a known game publisher', () => {
    expect(gamePublisherSource('Spotify', 'Spotify AB')).toBeNull()
    expect(gamePublisherSource('Spotify')).toBeNull()
  })

  it('spots launcher-like names', () => {
    for (const n of ['Steam', 'Epic Games Launcher', 'GOG GALAXY', 'Xbox', 'EasyAntiCheat', 'NVIDIA Overlay']) expect(isLauncherLike(n), n).toBe(true)
    for (const n of ['Cyberpunk 2077', 'Forza Horizon 5', 'Minecraft']) expect(isLauncherLike(n), n).toBe(false)
  })
})

describe('looksLikeGame', () => {
  it('catches Store games without a game config', () => {
    for (const n of ['Microsoft Solitaire Collection', 'Solitaire & Casual Games', 'Minecraft', 'Candy Crush Saga', 'Microsoft Minesweeper'])
      expect(looksLikeGame(n), n).toBe(true)
  })

  it('leaves apps and launchers alone', () => {
    for (const n of ['Xbox', 'Minecraft Launcher', 'Spotify', 'Calculator', 'Game Bar']) expect(looksLikeGame(n), n).toBe(false)
  })
})

describe('parseInstallDate', () => {
  it('reads registry and ISO dates', () => {
    expect(parseInstallDate('20241005')).toBe('2024-10-05')
    expect(parseInstallDate('2023-02-11T10:00:00Z')).toBe('2023-02-11')
  })

  it('returns undefined for junk', () => {
    expect(parseInstallDate(undefined)).toBeUndefined()
    expect(parseInstallDate(null)).toBeUndefined()
    expect(parseInstallDate('')).toBeUndefined()
    expect(parseInstallDate('not a date')).toBeUndefined()
  })
})

describe('isSteamNonGame', () => {
  it('skips Steamworks redistributables and runtimes', () => {
    expect(isSteamNonGame('228980', 'Steamworks Common Redistributables')).toBe(true)
    expect(isSteamNonGame('1628350', 'Steam Linux Runtime 3.0 (sniper)')).toBe(true)
    expect(isSteamNonGame('999999', 'Proton Experimental')).toBe(true)
  })

  it('keeps games', () => {
    expect(isSteamNonGame('1091500', 'Cyberpunk 2077')).toBe(false)
  })
})
