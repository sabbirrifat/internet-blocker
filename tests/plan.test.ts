import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { ScannedEntry } from '@shared/types'

// The firewall module reaches PowerShell through Electron; planning never does.
vi.mock('electron', () => ({ app: { isPackaged: false, getAppPath: () => process.cwd() } }))

const { planPrograms } = await import('../src/main/firewall')
const { findExecutables } = await import('../src/main/scanner/executables')

let root: string
const file = (...parts: string[]): string => join(root, ...parts)

beforeAll(async () => {
  root = await fs.mkdtemp(join(tmpdir(), 'ib-plan-'))
  const files = [
    ['Launcher.exe'],
    ['bin', 'Game.exe'],
    ['bin', 'CrashReporter.exe'],
    ['bin', 'readme.txt'],
    ['_CommonRedist', 'vcredist_x64.exe'],
    ['Redist', 'dxsetup.exe'],
    ['library', 'NestedGame', 'nested.exe'],
    ['tools', 'cmd.exe'],
    ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'too-deep.exe']
  ]
  for (const parts of files) {
    await fs.mkdir(file(...parts.slice(0, -1)), { recursive: true })
    await fs.writeFile(file(...parts), '')
  }
})

afterAll(async () => {
  await fs.rm(root, { recursive: true, force: true })
})

describe('findExecutables', () => {
  it('finds exes, skipping redistributables, excluded folders and deep paths', async () => {
    const res = await findExecutables(root, { excludeDirs: [file('library', 'NestedGame')] })
    expect(res.truncated).toBe(false)
    expect(res.files).toEqual(
      [file('bin', 'CrashReporter.exe'), file('bin', 'Game.exe'), file('Launcher.exe'), file('tools', 'cmd.exe')].sort((a, b) => a.localeCompare(b))
    )
  })

  it('stops at the file cap and says so', async () => {
    const res = await findExecutables(root, { maxFiles: 2 })
    expect(res.files).toHaveLength(2)
    expect(res.truncated).toBe(true)
  })

  it('returns nothing for a folder that does not exist', async () => {
    expect(await findExecutables(file('missing'))).toEqual({ files: [], truncated: false })
  })
})

describe('planPrograms', () => {
  const entryFor = (e: Partial<ScannedEntry>): ScannedEntry => ({ id: 'reg:game', name: 'Game', category: 'game', source: 'registry', scope: 'folder', installLocation: root, ...e })

  it('covers every exe in the folder except nested games and protected files', async () => {
    const nested: ScannedEntry = entryFor({ id: 'steam:nested', name: 'Nested', installLocation: file('library', 'NestedGame') })
    const entry = entryFor({})
    const plan = await planPrograms(entry, [entry, nested])
    expect(plan.programs.sort()).toEqual([file('bin', 'CrashReporter.exe'), file('bin', 'Game.exe'), file('Launcher.exe')].sort())
    const cmd = plan.executables.find((e) => e.path === file('tools', 'cmd.exe'))
    expect(cmd).toMatchObject({ protected: true, reason: 'Windows system program' })
    expect(plan.executables.some((e) => e.path.includes('NestedGame'))).toBe(false)
  })

  it('blocks only the chosen exe for single-exe entries', async () => {
    const plan = await planPrograms(entryFor({ scope: 'exe', mainExe: file('bin', 'Game.exe') }), [])
    expect(plan.programs).toEqual([file('bin', 'Game.exe')])
  })

  it('adds the main exe even when it lives outside the folder', async () => {
    const outside = join(tmpdir(), 'elsewhere', 'helper.exe')
    const plan = await planPrograms(entryFor({ installLocation: file('bin'), mainExe: outside }), [])
    expect(plan.programs).toContain(outside)
    expect(plan.programs).toContain(file('bin', 'Game.exe'))
  })
})
