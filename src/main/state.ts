import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import type { ScannedEntry, Settings } from '@shared/types'

export interface BlockRecord {
  name: string
  blockedAt: string
  programs: string[]
  packageSid?: string
  ruleCount: number
}

export interface AppState {
  version: 1
  blocked: Record<string, BlockRecord>
  custom: ScannedEntry[]
  settings: Settings
}

export interface LibraryCache {
  scannedAt: string
  entries: ScannedEntry[]
}

const DEFAULT_STATE: AppState = { version: 1, blocked: {}, custom: [], settings: { showSystem: false } }

const file = (name: string): string => join(app.getPath('userData'), name)

async function readJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(path, 'utf8')) as T
  } catch {
    return null
  }
}

/** Writes to a temp file first so a crash never leaves half a file behind. */
async function writeJson(path: string, data: unknown): Promise<void> {
  const tmp = `${path}.tmp`
  await fs.mkdir(join(path, '..'), { recursive: true })
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
  await fs.rename(tmp, path)
}

let state: AppState | null = null

export async function loadState(): Promise<AppState> {
  if (state) return state
  const saved = await readJson<Partial<AppState>>(file('state.json'))
  state = {
    ...DEFAULT_STATE,
    ...saved,
    blocked: saved?.blocked ?? {},
    custom: saved?.custom ?? [],
    settings: { ...DEFAULT_STATE.settings, ...saved?.settings },
    version: 1
  }
  return state
}

export async function saveState(): Promise<void> {
  if (state) await writeJson(file('state.json'), state)
}

export async function loadLibraryCache(): Promise<LibraryCache | null> {
  return readJson<LibraryCache>(file('library.json'))
}

export async function saveLibraryCache(cache: LibraryCache): Promise<void> {
  await writeJson(file('library.json'), cache)
}
