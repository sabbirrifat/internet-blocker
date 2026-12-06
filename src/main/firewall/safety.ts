// Guards against blocking Windows itself or blocking a whole system folder
// because of bad registry data.
import { win32 } from 'node:path'
import { isInside, pathKey } from '../paths'

const env = (name: string, fallback: string): string => process.env[name] ?? fallback

function systemRoots(): string[] {
  return [env('SystemRoot', 'C:\\Windows'), env('windir', 'C:\\Windows')]
}

/** Folders that must never be used as a whole-folder block target. */
function genericFolders(): string[] {
  const user = env('USERPROFILE', 'C:\\Users\\Default')
  const drive = env('SystemDrive', 'C:')
  return [
    env('ProgramFiles', 'C:\\Program Files'),
    env('ProgramFiles(x86)', 'C:\\Program Files (x86)'),
    env('ProgramW6432', 'C:\\Program Files'),
    win32.join(env('ProgramFiles', 'C:\\Program Files'), 'Common Files'),
    win32.join(env('ProgramFiles(x86)', 'C:\\Program Files (x86)'), 'Common Files'),
    win32.join(env('ProgramFiles', 'C:\\Program Files'), 'WindowsApps'),
    env('ProgramData', 'C:\\ProgramData'),
    win32.join(drive + '\\', 'Users'),
    user,
    win32.join(user, 'Desktop'),
    win32.join(user, 'Downloads'),
    win32.join(user, 'Documents'),
    env('APPDATA', win32.join(user, 'AppData', 'Roaming')),
    env('LOCALAPPDATA', win32.join(user, 'AppData', 'Local')),
    win32.join(env('LOCALAPPDATA', win32.join(user, 'AppData', 'Local')), 'Programs'),
    win32.join(env('LOCALAPPDATA', win32.join(user, 'AppData', 'Local')), 'Temp'),
    win32.join(user, 'AppData'),
    env('TEMP', 'C:\\Windows\\Temp')
  ]
}

const PROTECTED_EXE_NAMES = new Set([
  'explorer.exe',
  'svchost.exe',
  'lsass.exe',
  'services.exe',
  'wininit.exe',
  'winlogon.exe',
  'csrss.exe',
  'smss.exe',
  'dwm.exe',
  'msiexec.exe',
  'rundll32.exe',
  'dllhost.exe',
  'conhost.exe',
  'powershell.exe',
  'cmd.exe'
])

let selfExe = process.execPath

/** Lets tests or the app tell the guard which exe is its own. */
export function setSelfExe(path: string): void {
  selfExe = path
}

export function isDriveRoot(p: string): boolean {
  return /^[a-z]:\\?$/i.test(p.trim())
}

/** A folder that is too broad to block as a whole (drive root, Program Files, a user folder, Windows). */
export function isGenericFolder(dir: string): boolean {
  if (isDriveRoot(dir)) return true
  const key = pathKey(dir)
  if (systemRoots().some((r) => isInside(dir, r))) return true
  return genericFolders().some((g) => pathKey(g) === key)
}

/** Returns why an exe must not be blocked, or null when it is fine. */
export function protectedReason(exe: string): string | null {
  if (systemRoots().some((r) => isInside(exe, r))) return 'Part of Windows'
  const base = win32.basename(exe).toLowerCase()
  if (PROTECTED_EXE_NAMES.has(base)) return 'Windows system program'
  if (pathKey(exe) === pathKey(selfExe)) return 'Internet Blocker itself'
  return null
}

/** Whether a folder can be used as the block target for an entry. */
export function isSafeInstallFolder(dir: string | undefined): dir is string {
  return !!dir && !isGenericFolder(dir)
}
