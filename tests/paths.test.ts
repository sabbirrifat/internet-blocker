import { describe, expect, it } from 'vitest'
import { cleanPath, exeFromCommand, isInside, isStrictlyInside, pathKey } from '../src/main/paths'

describe('cleanPath', () => {
  it('removes quotes, icon indexes and trailing slashes', () => {
    expect(cleanPath('"C:\\Program Files\\App\\app.exe",0')).toBe('C:\\Program Files\\App\\app.exe')
    expect(cleanPath('C:\\Program Files\\App\\app.exe,-101')).toBe('C:\\Program Files\\App\\app.exe')
    expect(cleanPath('  D:/Games/Thing/  ')).toBe('D:\\Games\\Thing')
    expect(cleanPath('C:\\')).toBe('C:\\')
  })

  it('expands environment variables', () => {
    const windows = process.env.SystemRoot ?? 'C:\\Windows'
    expect(cleanPath('%SystemRoot%\\System32\\notepad.exe')?.toLowerCase()).toBe(`${windows}\\System32\\notepad.exe`.toLowerCase())
  })

  it('rejects relative paths and empty values', () => {
    expect(cleanPath('app.exe')).toBeUndefined()
    expect(cleanPath('')).toBeUndefined()
    expect(cleanPath(null)).toBeUndefined()
    expect(cleanPath('%NOT_A_REAL_VAR_123%\\x.exe')).toBeUndefined()
  })
})

describe('folder containment', () => {
  it('compares without case or trailing slashes', () => {
    expect(pathKey('C:\\Games\\X\\')).toBe('c:\\games\\x')
    expect(isInside('c:\\games\\x\\bin\\x.exe', 'C:\\Games\\X')).toBe(true)
    expect(isInside('C:\\Games\\X', 'C:\\Games\\X\\')).toBe(true)
    expect(isStrictlyInside('C:\\Games\\X', 'C:\\Games\\X')).toBe(false)
    expect(isStrictlyInside('C:\\Games\\X\\Y', 'C:\\Games\\X')).toBe(true)
  })

  it('does not treat a sibling with the same prefix as inside', () => {
    expect(isInside('C:\\Games\\XY\\x.exe', 'C:\\Games\\X')).toBe(false)
  })

  it('treats everything on a drive as inside its root', () => {
    expect(isInside('C:\\anything\\x.exe', 'C:\\')).toBe(true)
  })
})

describe('exeFromCommand', () => {
  it('takes the exe out of uninstall commands', () => {
    expect(exeFromCommand('"C:\\Program Files\\App\\unins000.exe" /SILENT')).toBe('C:\\Program Files\\App\\unins000.exe')
    expect(exeFromCommand('C:\\Apps\\Tool\\uninstall.exe --remove')).toBe('C:\\Apps\\Tool\\uninstall.exe')
    expect(exeFromCommand('MsiExec.exe /X{GUID}')).toBeUndefined()
    expect(exeFromCommand(undefined)).toBeUndefined()
  })
})
