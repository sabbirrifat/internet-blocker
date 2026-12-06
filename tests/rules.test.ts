import { describe, expect, it } from 'vitest'
import { buildRules, entryIdFromDescription, ruleDescription, ruleName, shortHash } from '../src/main/firewall/rules'

describe('rule names', () => {
  it('is readable and carries a stable hash of the entry id', () => {
    const name = ruleName('Discord', 'reg:HKCU:Discord', 'out', 1)
    expect(name).toBe(`Internet Blocker: Discord [out 1] {${shortHash('reg:HKCU:Discord')}}`)
    expect(shortHash('reg:HKCU:Discord')).toMatch(/^[0-9a-f]{8}$/)
    expect(ruleName('Discord', 'reg:HKCU:Discord', 'out', 1)).toBe(name)
  })

  it('differs per entry, direction and index', () => {
    const names = new Set([
      ruleName('App', 'a', 'out', 1),
      ruleName('App', 'b', 'out', 1),
      ruleName('App', 'a', 'in', 1),
      ruleName('App', 'a', 'out', 2)
    ])
    expect(names.size).toBe(4)
  })

  it('strips characters that would break the name and caps its length', () => {
    const name = ruleName('Bad | name\r\nwith\ttabs', 'x', 'in', 3)
    expect(name).toContain('Bad name with tabs [in 3]')
    expect(name).not.toMatch(/[|\r\n\t]/)
    const long = ruleName('y'.repeat(300), 'x', 'out', 1)
    expect(long.match(/y+/)?.[0].length).toBe(80)
  })
})

describe('rule descriptions', () => {
  it('round-trips the entry id', () => {
    for (const id of ['steam:1091500', 'appx:Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'custom:abc', 'reg:HKLM64:{GUID-1}']) {
      expect(entryIdFromDescription(ruleDescription(id))).toBe(id)
    }
  })

  it('ignores rules the app did not create', () => {
    expect(entryIdFromDescription(null)).toBeNull()
    expect(entryIdFromDescription(undefined)).toBeNull()
    expect(entryIdFromDescription('')).toBeNull()
    expect(entryIdFromDescription('Allow Steam traffic')).toBeNull()
    expect(entryIdFromDescription('Managed by Internet Blocker. entry=   ')).toBeNull()
  })
})

describe('buildRules', () => {
  it('creates an outbound and an inbound rule per program', () => {
    const rules = buildRules('steam:1', 'Game', ['C:\\Games\\Game\\game.exe', 'C:\\Games\\Game\\launcher.exe'])
    expect(rules).toHaveLength(4)
    expect(rules.map((r) => r.direction)).toEqual(['out', 'in', 'out', 'in'])
    expect(rules.map((r) => r.program)).toEqual([
      'C:\\Games\\Game\\game.exe',
      'C:\\Games\\Game\\game.exe',
      'C:\\Games\\Game\\launcher.exe',
      'C:\\Games\\Game\\launcher.exe'
    ])
    expect(new Set(rules.map((r) => r.name)).size).toBe(4)
    for (const r of rules) {
      expect(entryIdFromDescription(r.description)).toBe('steam:1')
      expect(r.packageSid).toBeUndefined()
    }
  })

  it('puts the Store package pair first when there is a package SID', () => {
    const sid = 'S-1-15-2-1-2-3-4-5-6-7'
    const rules = buildRules('appx:Pkg', 'Store App', ['C:\\Apps\\app.exe'], sid)
    expect(rules).toHaveLength(4)
    expect(rules.slice(0, 2).every((r) => r.packageSid === sid && r.program === undefined)).toBe(true)
    expect(rules.slice(2).every((r) => r.program === 'C:\\Apps\\app.exe' && r.packageSid === undefined)).toBe(true)
    expect(rules[0].name).toContain('[out 1]')
    expect(rules[2].name).toContain('[out 2]')
  })

  it('returns nothing when there is nothing to block', () => {
    expect(buildRules('x', 'X', [])).toEqual([])
  })
})
