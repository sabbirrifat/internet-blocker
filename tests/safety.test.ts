import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { isDriveRoot, isGenericFolder, isSafeInstallFolder, protectedReason, setSelfExe } from '../src/main/firewall/safety'

const windows = process.env.SystemRoot ?? 'C:\\Windows'
const programFiles = process.env.ProgramFiles ?? 'C:\\Program Files'
const programFilesX86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)'
const user = process.env.USERPROFILE ?? 'C:\\Users\\Default'

describe('isGenericFolder', () => {
  it('refuses drive roots', () => {
    for (const p of ['C:', 'C:\\', 'd:\\', 'G:']) {
      expect(isDriveRoot(p)).toBe(true)
      expect(isGenericFolder(p)).toBe(true)
    }
    expect(isDriveRoot('C:\\Games')).toBe(false)
  })

  it('refuses Windows and anything inside it', () => {
    expect(isGenericFolder(windows)).toBe(true)
    expect(isGenericFolder(join(windows, 'System32'))).toBe(true)
  })

  it('refuses shared top-level folders, whatever the case or trailing slash', () => {
    for (const p of [
      programFiles,
      programFiles.toUpperCase(),
      programFiles + '\\',
      programFilesX86,
      join(programFiles, 'Common Files'),
      join(programFiles, 'WindowsApps'),
      process.env.ProgramData ?? 'C:\\ProgramData',
      user,
      join(user, 'Desktop'),
      join(user, 'Downloads'),
      join(user, 'AppData', 'Local', 'Programs')
    ]) {
      expect(isGenericFolder(p), p).toBe(true)
    }
  })

  it('accepts real program folders', () => {
    for (const p of [
      join(programFiles, 'Mozilla Firefox'),
      join(programFilesX86, 'Steam'),
      'D:\\SteamLibrary\\steamapps\\common\\Cyberpunk 2077',
      join(user, 'AppData', 'Local', 'Discord'),
      join(user, 'AppData', 'Local', 'Programs', 'Microsoft VS Code')
    ]) {
      expect(isGenericFolder(p), p).toBe(false)
      expect(isSafeInstallFolder(p)).toBe(true)
    }
    expect(isSafeInstallFolder(undefined)).toBe(false)
    expect(isSafeInstallFolder('')).toBe(false)
  })
})

describe('protectedReason', () => {
  afterAll(() => setSelfExe(process.execPath))

  it('protects files that are part of Windows', () => {
    expect(protectedReason(join(windows, 'System32', 'curl.exe'))).toBe('Part of Windows')
    expect(protectedReason(join(windows, 'explorer.exe'))).toBe('Part of Windows')
  })

  it('protects Windows system programs wherever they are', () => {
    expect(protectedReason('D:\\Odd\\svchost.exe')).toBe('Windows system program')
    expect(protectedReason('C:\\Tools\\EXPLORER.EXE')).toBe('Windows system program')
  })

  it('protects its own exe', () => {
    setSelfExe('C:\\Program Files\\Internet Blocker\\InternetBlocker.exe')
    expect(protectedReason('c:\\program files\\internet blocker\\internetblocker.exe')).toBe('Internet Blocker itself')
  })

  it('allows ordinary programs', () => {
    expect(protectedReason(join(programFiles, 'Mozilla Firefox', 'firefox.exe'))).toBeNull()
    expect(protectedReason('D:\\SteamLibrary\\steamapps\\common\\Game\\game.exe')).toBeNull()
  })
})
