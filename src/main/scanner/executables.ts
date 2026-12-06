import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { isInside } from '../paths'

/** Folders full of installers and redistributables that never need internet blocking. */
const SKIP_DIRS = new Set([
  '_commonredist',
  'commonredist',
  'redist',
  'redists',
  'redistributables',
  '__installer',
  'directx',
  'vcredist',
  'dotnetfx',
  'support',
  '$recycle.bin',
  // Steam's game library lives inside the Steam folder; games are separate entries.
  'steamapps',
  'node_modules',
  '.git'
])

export interface FindOptions {
  maxDepth?: number
  maxFiles?: number
  maxDirs?: number
  /** Nested folders that belong to other entries (e.g. Steam's own game library). */
  excludeDirs?: string[]
}

export interface FindResult {
  files: string[]
  truncated: boolean
}

/** Breadth-first search for .exe files under `root`, with limits so huge folders stay fast. */
export async function findExecutables(root: string, options: FindOptions = {}): Promise<FindResult> {
  const maxDepth = options.maxDepth ?? 6
  const maxFiles = options.maxFiles ?? 300
  const maxDirs = options.maxDirs ?? 5000
  const exclude = options.excludeDirs ?? []
  const files: string[] = []
  let truncated = false
  let visited = 0
  let queue: { dir: string; depth: number }[] = [{ dir: root, depth: 0 }]

  while (queue.length > 0) {
    const next: typeof queue = []
    for (const { dir, depth } of queue) {
      if (visited++ >= maxDirs) {
        truncated = true
        break
      }
      let entries: import('node:fs').Dirent[]
      try {
        entries = await fs.readdir(dir, { withFileTypes: true })
      } catch {
        continue
      }
      for (const e of entries) {
        const full = join(dir, e.name)
        if (e.isSymbolicLink()) continue
        if (e.isDirectory()) {
          if (depth + 1 > maxDepth) continue
          if (SKIP_DIRS.has(e.name.toLowerCase())) continue
          if (exclude.some((x) => isInside(full, x))) continue
          next.push({ dir: full, depth: depth + 1 })
        } else if (e.isFile() && e.name.toLowerCase().endsWith('.exe')) {
          if (files.length >= maxFiles) {
            truncated = true
            break
          }
          files.push(full)
        }
      }
      if (truncated && files.length >= maxFiles) break
    }
    if (truncated) break
    queue = next
  }
  files.sort((a, b) => a.localeCompare(b))
  return { files, truncated }
}

const NOT_MAIN = /unins|uninstall|setup|install|update|crash|report|helper|redist|vc_|dxsetup|launcher_|cleanup|elevat|notif|service|agent|bootstrap|cefprocess|webhelper|qtwebengine|sandbox/i

const simplify = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const depthOf = (f: string): number => f.split('\\').length

/** How much an exe's file name looks like the program's name (0 = not at all). */
export function nameScore(file: string, name: string, minDepth: number): number {
  const target = simplify(name.replace(/\b(v?\d+(\.\d+)*|x64|x86|64-bit|32-bit|\(user\)|version)\b/gi, ''))
  const base = simplify((file.split('\\').pop() ?? '').replace(/\.exe$/i, ''))
  if (base.length < 2 || target.length < 2) return 0
  let score = 0
  if (base === target) score = 100
  else if (target.startsWith(base) || base.startsWith(target)) score = 70 - Math.abs(base.length - target.length)
  else if (target.includes(base) || base.includes(target)) score = 45 - Math.abs(base.length - target.length)
  else {
    const firstWord = simplify(name.split(/\s+/)[0] ?? '')
    if (firstWord.length >= 3 && base.startsWith(firstWord)) score = 30 - Math.abs(base.length - firstWord.length)
  }
  if (score <= 0) return 0
  return Math.max(1, score - (depthOf(file) - minDepth) * 8)
}

/**
 * Guesses the main exe of a program folder: prefers file names that look like
 * the program's name and sit near the top of the folder, then the biggest file
 * that is not an installer or helper.
 */
export async function guessMainExe(files: string[], name: string): Promise<string | undefined> {
  if (files.length === 0) return undefined
  const candidates = files.filter((f) => !NOT_MAIN.test(f.split('\\').pop() ?? ''))
  const pool = candidates.length > 0 ? candidates : files
  const minDepth = Math.min(...pool.map(depthOf))
  let top: { file: string; score: number } | undefined
  for (const f of pool) {
    const score = nameScore(f, name, minDepth)
    if (score > 0 && (!top || score > top.score)) top = { file: f, score }
  }
  if (top) return top.file
  let best: { file: string; size: number } | undefined
  for (const file of pool.slice(0, 60)) {
    try {
      const { size } = await fs.stat(file)
      if (!best || size > best.size) best = { file, size }
    } catch {
      /* ignore */
    }
  }
  return best?.file
}

/** Sum of file sizes under a folder, bounded so it never takes long. */
export async function folderSize(root: string, maxEntries = 20000): Promise<number | undefined> {
  let total = 0
  let seen = 0
  const stack = [root]
  while (stack.length > 0) {
    const dir = stack.pop()!
    let entries: import('node:fs').Dirent[]
    try {
      entries = await fs.readdir(dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const e of entries) {
      if (++seen > maxEntries) return undefined
      const full = join(dir, e.name)
      if (e.isSymbolicLink()) continue
      if (e.isDirectory()) stack.push(full)
      else if (e.isFile()) {
        try {
          total += (await fs.stat(full)).size
        } catch {
          /* ignore */
        }
      }
    }
  }
  return total
}
