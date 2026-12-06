import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ScannedEntry } from '@shared/types'
import { findOwner, mergeEntries, nestedGameFolders, type MergeInput } from '../src/main/scanner/merge'

const user = process.env.USERPROFILE ?? 'C:\\Users\\Default'

function entry(e: Partial<ScannedEntry> & Pick<ScannedEntry, 'id' | 'name'>): ScannedEntry {
  return { category: 'app', source: 'registry', scope: 'folder', ...e }
}

function input(parts: Partial<MergeInput>): MergeInput {
  return { launcher: [], appx: [], xboxFolders: [], registry: [], gamebar: [], shortcuts: [], libraryRoots: [], ...parts }
}

const cyberpunkDir = 'D:\\SteamLibrary\\steamapps\\common\\Cyberpunk 2077'
const cyberpunk = (): ScannedEntry =>
  entry({ id: 'steam:1091500', name: 'Cyberpunk 2077', category: 'game', source: 'steam', installLocation: cyberpunkDir, steamAppId: '1091500' })

describe('mergeEntries', () => {
  it("folds a launcher game's own uninstall entry into the launcher entry", () => {
    const result = mergeEntries(
      input({
        launcher: [cyberpunk()],
        registry: [
          entry({
            id: 'reg:HKLM64:Steam App 1091500',
            name: 'Cyberpunk 2077',
            publisher: 'CD PROJEKT RED',
            installLocation: cyberpunkDir.toUpperCase() + '\\',
            iconSource: 'C:\\icon.ico',
            version: '2.1'
          })
        ]
      })
    )
    expect(result).toHaveLength(1)
    expect(result[0].id).toBe('steam:1091500')
    expect(result[0].publisher).toBe('CD PROJEKT RED')
    expect(result[0].version).toBe('2.1')
    // The uninstaller's icon is usually generic, so it is not copied.
    expect(result[0].iconSource).toBeUndefined()
  })

  it('removes duplicates that share an install folder and fills gaps from the later one', () => {
    const result = mergeEntries(
      input({
        registry: [
          entry({ id: 'reg:HKLM64:A', name: 'Tool', installLocation: 'D:\\Apps\\Tool' }),
          entry({ id: 'reg:HKLM32:A', name: 'Tool', installLocation: 'd:\\apps\\tool\\', publisher: 'Contoso', sizeBytes: 10 })
        ]
      })
    )
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ id: 'reg:HKLM64:A', publisher: 'Contoso', sizeBytes: 10 })
  })

  it('removes duplicates without a folder by their main exe', () => {
    const result = mergeEntries(
      input({
        registry: [
          entry({ id: 'reg:1', name: 'One', mainExe: 'D:\\x\\one.exe', scope: 'exe' }),
          entry({ id: 'reg:2', name: 'One again', mainExe: 'd:\\X\\ONE.exe', scope: 'exe' })
        ]
      })
    )
    expect(result.map((e) => e.id)).toEqual(['reg:1'])
  })

  it('treats uninstall entries inside a game library as games', () => {
    const result = mergeEntries(
      input({
        libraryRoots: ['D:\\SteamLibrary\\steamapps\\common'],
        registry: [entry({ id: 'reg:x', name: 'Mystery', installLocation: 'D:\\SteamLibrary\\steamapps\\common\\Mystery' })]
      })
    )
    expect(result[0].category).toBe('game')
  })

  it('upgrades an app Game Bar saw running to a game and uses that exe', () => {
    const result = mergeEntries(
      input({
        registry: [entry({ id: 'reg:g', name: 'Indie Game', installLocation: 'D:\\Games\\Indie', mainExe: 'D:\\Games\\Indie\\setup.exe' })],
        gamebar: [entry({ id: 'gamebar:1', name: 'Indie', category: 'game', source: 'gamebar', mainExe: 'D:\\Games\\Indie\\bin\\Indie.exe', scope: 'exe' })]
      })
    )
    expect(result).toHaveLength(1)
    expect(result[0]).toMatchObject({ id: 'reg:g', category: 'game', mainExe: 'D:\\Games\\Indie\\bin\\Indie.exe' })
  })

  it('keeps launchers as apps even when Game Bar saw their exe', () => {
    const result = mergeEntries(
      input({
        registry: [entry({ id: 'reg:riot', name: 'Riot Client', installLocation: 'C:\\Riot Games\\Riot Client' })],
        gamebar: [entry({ id: 'gamebar:2', name: 'x', category: 'game', source: 'gamebar', mainExe: 'C:\\Riot Games\\Riot Client\\RiotClientServices.exe', scope: 'exe' })]
      })
    )
    expect(result).toHaveLength(1)
    expect(result[0].category).toBe('app')
  })

  it('adds Game Bar games nothing else knew about', () => {
    const result = mergeEntries(
      input({ gamebar: [entry({ id: 'gamebar:3', name: 'Portable', category: 'game', source: 'gamebar', mainExe: 'E:\\Portable\\game.exe', scope: 'exe' })] })
    )
    expect(result.map((e) => e.id)).toEqual(['gamebar:3'])
  })

  it('lets a shortcut named like the program set its main exe and icon', () => {
    const discordDir = join(user, 'AppData', 'Local', 'Discord')
    const target = join(discordDir, 'app-1.0.9', 'Discord.exe')
    const result = mergeEntries(
      input({
        registry: [entry({ id: 'reg:discord', name: 'Discord', installLocation: discordDir, mainExe: join(discordDir, 'Update.exe') })],
        shortcuts: [{ name: 'Discord', target }]
      })
    )
    expect(result).toHaveLength(1)
    expect(result[0].mainExe).toBe(target)
    expect(result[0].iconSource).toBe(target)
  })

  it('does not let a differently named shortcut replace a known main exe', () => {
    const result = mergeEntries(
      input({
        registry: [entry({ id: 'reg:suite', name: 'Office Suite', installLocation: 'D:\\Suite', mainExe: 'D:\\Suite\\suite.exe' })],
        shortcuts: [{ name: 'Spreadsheet', target: 'D:\\Suite\\sheet.exe' }]
      })
    )
    expect(result[0].mainExe).toBe('D:\\Suite\\suite.exe')
  })

  it('adds programs known only from a shortcut, blocking just the exe when the folder is shared', () => {
    const result = mergeEntries(
      input({
        shortcuts: [
          { name: 'Portable Tool', target: 'D:\\Tools\\Portable\\tool.exe' },
          { name: 'Desktop Thing', target: join(user, 'Desktop', 'thing.exe') }
        ]
      })
    )
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({ source: 'startmenu', scope: 'folder', installLocation: 'D:\\Tools\\Portable', category: 'app' })
    expect(result[0].id).toMatch(/^lnk:[0-9a-f]{16}$/)
    expect(result[1]).toMatchObject({ scope: 'exe', installLocation: undefined, mainExe: join(user, 'Desktop', 'thing.exe') })
  })
})

describe('findOwner and nestedGameFolders', () => {
  const steam = entry({ id: 'reg:steam', name: 'Steam', installLocation: 'C:\\Program Files (x86)\\Steam' })
  const inner = entry({ id: 'steam:1', name: 'Inner', category: 'game', source: 'steam', installLocation: 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Inner' })
  const other = entry({ id: 'steam:2', name: 'Elsewhere', category: 'game', source: 'steam', installLocation: 'D:\\Games\\Elsewhere' })

  it('picks the most specific owning folder', () => {
    expect(findOwner('C:\\Program Files (x86)\\Steam\\steamapps\\common\\Inner\\bin\\inner.exe', [steam, inner])?.id).toBe('steam:1')
    expect(findOwner('C:\\Program Files (x86)\\Steam\\steam.exe', [steam, inner])?.id).toBe('reg:steam')
    expect(findOwner('C:\\Program Files (x86)\\Steamy\\x.exe', [steam, inner])).toBeUndefined()
  })

  it('lists game folders nested inside an entry', () => {
    expect(nestedGameFolders(steam, [steam, inner, other])).toEqual([inner.installLocation])
    expect(nestedGameFolders(inner, [steam, inner, other])).toEqual([])
    expect(nestedGameFolders(entry({ id: 'x', name: 'x', scope: 'exe' }), [inner])).toEqual([])
  })
})
