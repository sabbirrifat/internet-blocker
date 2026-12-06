import { describe, expect, it, vi } from 'vitest'

// steam.ts pulls in the artwork module, which imports Electron. Nothing here calls it.
vi.mock('electron', () => ({ app: {}, nativeImage: {}, net: {} }))

const { parseVdf, vdfGet, vdfObject, vdfString } = await import('../src/main/scanner/vdf')
const { libraryPaths, parseAppManifest } = await import('../src/main/scanner/games/steam')

describe('parseVdf', () => {
  it('parses nested objects and quoted values', () => {
    const root = parseVdf(`"Root"\n{\n  "a"  "1"\n  "child"\n  {\n    "b" "two words"\n  }\n}`)
    expect(root).toEqual({ Root: { a: '1', child: { b: 'two words' } } })
  })

  it('handles escapes, comments and unquoted tokens', () => {
    const root = parseVdf(`// a comment\n"x"\n{\n  "path" "C:\\\\Games\\\\Steam" // trailing\n  key value\n  "quote" "say \\"hi\\""\n}`)
    expect(root.x).toEqual({ path: 'C:\\Games\\Steam', key: 'value', quote: 'say "hi"' })
  })

  it('survives unbalanced braces without throwing', () => {
    expect(() => parseVdf('"a" { "b" "c" } } }')).not.toThrow()
    expect(parseVdf('"a" { "b" "c"').a).toEqual({ b: 'c' })
  })

  it('looks keys up case-insensitively', () => {
    const root = parseVdf('"AppState" { "AppID" "42" "Inner" { } }')
    expect(vdfGet(root, 'appstate')).toBeTypeOf('object')
    expect(vdfString(vdfObject(root, 'APPSTATE'), 'appid')).toBe('42')
    expect(vdfString(vdfObject(root, 'appstate'), 'inner')).toBeUndefined()
    expect(vdfObject(vdfObject(root, 'appstate'), 'appid')).toBeUndefined()
  })
})

describe('libraryPaths', () => {
  it('reads the current libraryfolders.vdf layout', () => {
    const text = `"libraryfolders"
{
  "0"
  {
    "path"    "C:\\\\Program Files (x86)\\\\Steam"
    "label"   ""
    "apps" { "228980" "123" }
  }
  "1"
  {
    "path"    "D:\\\\SteamLibrary"
    "apps" { "1091500" "456" }
  }
}`
    expect(libraryPaths(text)).toEqual(['C:\\Program Files (x86)\\Steam', 'D:\\SteamLibrary'])
  })

  it('reads the legacy layout where numbered keys hold the path directly', () => {
    const text = `"LibraryFolders"\n{\n  "TimeNextStatsReport" "1690000000"\n  "ContentStatsID" "-123"\n  "1" "D:\\\\Games\\\\Steam"\n}`
    expect(libraryPaths(text)).toEqual(['D:\\Games\\Steam'])
  })

  it('returns nothing for unrelated files', () => {
    expect(libraryPaths('"something" { "a" "b" }')).toEqual([])
    expect(libraryPaths('')).toEqual([])
  })
})

describe('parseAppManifest', () => {
  it('reads id, name, folder, size and update time', () => {
    const text = `"AppState"
{
  "appid"       "1091500"
  "Universe"    "1"
  "name"        "Cyberpunk 2077"
  "StateFlags"  "4"
  "installdir"  "Cyberpunk 2077"
  "LastUpdated" "1714000000"
  "SizeOnDisk"  "70000000000"
}`
    expect(parseAppManifest(text)).toEqual({
      appId: '1091500',
      name: 'Cyberpunk 2077',
      installDir: 'Cyberpunk 2077',
      sizeOnDisk: 70000000000,
      lastUpdated: 1714000000
    })
  })

  it('leaves out missing or zero numbers', () => {
    const m = parseAppManifest('"AppState" { "appid" "1" "name" "X" "installdir" "X" "SizeOnDisk" "0" }')
    expect(m).toEqual({ appId: '1', name: 'X', installDir: 'X', sizeOnDisk: undefined, lastUpdated: undefined })
  })

  it('rejects manifests without the required fields', () => {
    expect(parseAppManifest('"AppState" { "appid" "1" "name" "X" }')).toBeNull()
    expect(parseAppManifest('"Other" { }')).toBeNull()
  })
})
