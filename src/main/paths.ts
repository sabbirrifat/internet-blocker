import { win32 } from 'node:path'

/** Cleans a Windows path from the registry: quotes, `,0` icon indexes, forward slashes, env vars. */
export function cleanPath(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined
  let p = raw.trim()
  // "C:\x\app.exe",0  or  C:\x\app.exe,0
  const quoted = p.match(/^"([^"]+)"/)
  if (quoted) p = quoted[1]
  else p = p.replace(/,\s*-?\d+$/, '')
  p = p.replace(/%([^%]+)%/g, (whole, name: string) => process.env[name] ?? whole)
  p = p.replace(/\//g, '\\').trim()
  if (!/^[a-zA-Z]:\\|^\\\\/.test(p)) return undefined
  p = win32.normalize(p)
  if (p.length > 3) p = p.replace(/\\+$/, '')
  return p
}

/** Case-insensitive comparison key. */
export function pathKey(p: string): string {
  return win32.normalize(p).replace(/\\+$/, '').toLowerCase()
}

/** True when `child` is `parent` itself or somewhere inside it. */
export function isInside(child: string, parent: string): boolean {
  const c = pathKey(child)
  const p = pathKey(parent)
  return c === p || c.startsWith(p.endsWith('\\') ? p : p + '\\')
}

export function isStrictlyInside(child: string, parent: string): boolean {
  return isInside(child, parent) && pathKey(child) !== pathKey(parent)
}

/** Takes the exe out of a command line such as `"C:\x\unins000.exe" /S`. */
export function exeFromCommand(command: string | undefined): string | undefined {
  if (!command) return undefined
  const quoted = command.match(/^\s*"([^"]+\.exe)"/i)
  if (quoted) return cleanPath(quoted[1])
  const bare = command.match(/^\s*(.+?\.exe)\b/i)
  return bare ? cleanPath(bare[1]) : undefined
}
