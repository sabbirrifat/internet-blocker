import { promises as fs } from 'node:fs'
import { basename, join } from 'node:path'
import { shell } from 'electron'
import { protectedReason } from '../firewall/safety'
import { cleanPath } from '../paths'

export interface Shortcut {
  name: string
  target: string
}

const SKIP = /unins|uninstall|readme|help|documentation|license|release notes|website|support|manual|changelog|setup|repair/i

async function walk(dir: string, depth: number, out: string[]): Promise<void> {
  let entries: import('node:fs').Dirent[]
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    const full = join(dir, e.name)
    if (e.isDirectory() && depth < 3) await walk(full, depth + 1, out)
    else if (e.isFile() && e.name.toLowerCase().endsWith('.lnk')) out.push(full)
  }
}

/** Start-menu shortcuts that point at a real .exe outside Windows. */
export async function scanStartMenu(): Promise<Shortcut[]> {
  const roots = [
    join(process.env.ProgramData ?? 'C:\\ProgramData', 'Microsoft', 'Windows', 'Start Menu', 'Programs'),
    join(process.env.APPDATA ?? '', 'Microsoft', 'Windows', 'Start Menu', 'Programs')
  ]
  const links: string[] = []
  for (const r of roots) await walk(r, 0, links)

  const out: Shortcut[] = []
  const seen = new Set<string>()
  for (const lnk of links) {
    const name = basename(lnk, '.lnk')
    if (SKIP.test(name)) continue
    let target: string | undefined
    try {
      target = cleanPath(shell.readShortcutLink(lnk).target)
    } catch {
      continue
    }
    if (!target || !target.toLowerCase().endsWith('.exe')) continue
    if (protectedReason(target) || SKIP.test(basename(target))) continue
    const key = target.toLowerCase()
    if (seen.has(key)) continue
    try {
      await fs.access(target)
    } catch {
      continue
    }
    seen.add(key)
    out.push({ name, target })
  }
  return out
}
