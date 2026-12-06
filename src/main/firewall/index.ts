import type { ExecutableInfo, FirewallProfiles, ScannedEntry } from '@shared/types'
import { pathKey } from '../paths'
import { runScript } from '../powershell'
import { findExecutables } from '../scanner/executables'
import { nestedGameFolders } from '../scanner/merge'
import { buildRules } from './rules'
import { protectedReason } from './safety'

export interface FirewallRule {
  name: string
  description: string | null
  entryId: string | null
  program: string | null
  packageSid: string | null
  direction: 'in' | 'out'
  enabled: boolean
}

export interface RuleListing {
  rules: FirewallRule[]
  profiles: FirewallProfiles
  admin: boolean
}

type ScriptError = { error: 'ACCESS_DENIED' | 'FAILED'; message?: string }
type ApplyResult = { removed: number; added: number; errors: string[] | string | null }

const list = <T>(v: T[] | T | null | undefined): T[] => (v == null ? [] : Array.isArray(v) ? v : [v])

// Firewall changes run one at a time.
let queue: Promise<unknown> = Promise.resolve()
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn)
  queue = run.catch(() => undefined)
  return run
}

function check<T extends object>(res: T | ScriptError): T {
  if ('error' in res && res.error) {
    if (res.error === 'ACCESS_DENIED')
      throw new Error('Administrator rights are needed to change firewall rules. Restart Internet Blocker as administrator.')
    throw new Error(res.message || 'Windows Firewall refused the change.')
  }
  return res as T
}

export async function readRules(): Promise<RuleListing> {
  const res = check(
    await runScript<(Omit<RuleListing, 'rules'> & { rules: FirewallRule[] | FirewallRule | null }) | ScriptError>('firewall.ps1', {
      args: { Op: 'list' }
    })
  )
  return { ...res, rules: list(res.rules) }
}

export interface ProgramPlan {
  /** Executables that will get rules. */
  programs: string[]
  /** Everything found, with protected files marked. */
  executables: ExecutableInfo[]
  truncated: boolean
}

/** Works out which executables a block on `entry` covers. */
export async function planPrograms(entry: ScannedEntry, all: ScannedEntry[]): Promise<ProgramPlan> {
  const files = new Map<string, string>()
  let truncated = false
  if (entry.scope === 'folder' && entry.installLocation) {
    const res = await findExecutables(entry.installLocation, { excludeDirs: nestedGameFolders(entry, all) })
    for (const f of res.files) files.set(pathKey(f), f)
    truncated = res.truncated
  }
  if (entry.mainExe && !files.has(pathKey(entry.mainExe))) files.set(pathKey(entry.mainExe), entry.mainExe)

  const executables: ExecutableInfo[] = [...files.values()]
    .map((path) => {
      const reason = protectedReason(path)
      return { path, protected: reason !== null, reason: reason ?? undefined }
    })
    .sort((a, b) => a.path.localeCompare(b.path))
  return { programs: executables.filter((e) => !e.protected).map((e) => e.path), executables, truncated }
}

/** Replaces the entry's rules with a fresh set covering `programs` (and its Store package). */
export async function applyBlock(entry: ScannedEntry, programs: string[]): Promise<number> {
  const rules = buildRules(entry.id, entry.name, programs, entry.packageSid)
  if (rules.length === 0) throw new Error('No program files were found to block.')
  const res = check(
    await serialize(() =>
      runScript<ApplyResult | ScriptError>('firewall.ps1', {
        args: { Op: 'apply' },
        payload: { removeEntryIds: [entry.id], add: rules },
        timeoutMs: 180_000
      })
    )
  )
  const errors = list(res.errors)
  if (res.added === 0) throw new Error(errors[0] ?? 'Windows Firewall did not accept the rules.')
  return res.added
}

export async function removeEntryRules(entryIds: string[]): Promise<number> {
  const res = check(
    await serialize(() =>
      runScript<ApplyResult | ScriptError>('firewall.ps1', {
        args: { Op: 'apply' },
        payload: { removeEntryIds: entryIds, add: [] },
        timeoutMs: 120_000
      })
    )
  )
  return res.removed
}

export async function clearAllRules(): Promise<number> {
  const res = check(
    await serialize(() => runScript<ApplyResult | ScriptError>('firewall.ps1', { args: { Op: 'clear' }, timeoutMs: 120_000 }))
  )
  return res.removed
}
