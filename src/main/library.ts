// The library service: holds scanned entries, keeps block state in step with the
// firewall, and carries out block / unblock / restart / custom-program actions.
import { createHash } from 'node:crypto'
import { basename, dirname } from 'node:path'
import type {
  ActionResult,
  Category,
  EntryDetails,
  FirewallProfiles,
  LibraryEntry,
  LibrarySnapshot,
  OrphanRule,
  ScanProgress,
  ScannedEntry
} from '@shared/types'
import { isElevated } from './admin'
import { applyBlock, clearAllRules, planPrograms, readRules, removeEntryRules, type FirewallRule } from './firewall'
import { protectedReason } from './firewall/safety'
import { pathKey } from './paths'
import { psQuote, runCommand } from './powershell'
import { listProcesses, restartProgram, runningFor } from './processes'
import { scanLibrary } from './scanner'
import { loadLibraryCache, loadState, saveLibraryCache, saveState } from './state'

let scanned: ScannedEntry[] = []
let scannedAt: string | null = null
let firewall: FirewallProfiles | null = null
let orphans: OrphanRule[] = []
let scanning: Promise<void> | null = null
let custom: ScannedEntry[] = []

export function allEntries(): ScannedEntry[] {
  return [...scanned, ...custom]
}

export function getEntry(id: string): ScannedEntry | undefined {
  return custom.find((e) => e.id === id) ?? scanned.find((e) => e.id === id)
}

function toPublic(e: ScannedEntry): LibraryEntry {
  const { iconSource, coverPath, heroPath, ...rest } = e
  const enc = encodeURIComponent(e.id)
  return {
    ...rest,
    iconUrl: iconSource || e.mainExe ? `ib://icon/${enc}` : undefined,
    coverUrl: coverPath || e.steamAppId ? `ib://cover/${enc}` : undefined,
    heroUrl: heroPath || e.steamAppId ? `ib://hero/${enc}` : undefined
  }
}

export async function snapshot(): Promise<LibrarySnapshot> {
  const st = await loadState()
  const blocked: LibrarySnapshot['blocked'] = {}
  for (const [id, rec] of Object.entries(st.blocked)) blocked[id] = { blockedAt: rec.blockedAt, ruleCount: rec.ruleCount }
  return { entries: allEntries().map(toPublic), scannedAt, blocked, orphans, firewall }
}

/** Loads the cached library (or scans when there is none) and syncs with the firewall. */
export async function initialLoad(onProgress: (p: ScanProgress) => void): Promise<{ fromCache: boolean }> {
  const st = await loadState()
  custom = st.custom
  const cache = await loadLibraryCache()
  let fromCache = false
  if (cache && cache.entries.length > 0) {
    scanned = cache.entries
    scannedAt = cache.scannedAt
    fromCache = true
  } else {
    await rescan(onProgress)
  }
  await reconcile()
  return { fromCache }
}

export function rescan(onProgress: (p: ScanProgress) => void): Promise<void> {
  if (scanning) return scanning
  scanning = (async () => {
    const entries = await scanLibrary(onProgress)
    scanned = entries
    scannedAt = new Date().toISOString()
    await saveLibraryCache({ scannedAt, entries })
  })().finally(() => {
    scanning = null
  })
  return scanning
}

function nameFromRule(ruleName: string): string {
  return ruleName.match(/^Internet Blocker: (.+?) \[/)?.[1] ?? ruleName
}

/**
 * The firewall is the source of truth: rules deleted by hand unblock the entry,
 * rules without a saved record are adopted, and rules for unknown entries are orphans.
 */
export async function reconcile(): Promise<void> {
  let rules: FirewallRule[]
  try {
    const listing = await readRules()
    firewall = listing.profiles
    rules = listing.rules
  } catch {
    return
  }
  const st = await loadState()
  const byEntry = new Map<string, FirewallRule[]>()
  for (const r of rules) {
    if (!r.entryId) continue
    const arr = byEntry.get(r.entryId) ?? []
    arr.push(r)
    byEntry.set(r.entryId, arr)
  }
  for (const id of Object.keys(st.blocked)) if (!byEntry.has(id)) delete st.blocked[id]

  orphans = []
  for (const [id, entryRules] of byEntry) {
    const programs = [...new Set(entryRules.map((r) => r.program).filter((p): p is string => !!p))]
    const entry = getEntry(id)
    const record = st.blocked[id]
    if (record) record.ruleCount = entryRules.length
    else
      st.blocked[id] = {
        name: entry?.name ?? nameFromRule(entryRules[0].name),
        blockedAt: new Date().toISOString(),
        programs,
        packageSid: entryRules.find((r) => r.packageSid)?.packageSid ?? undefined,
        ruleCount: entryRules.length
      }
    if (!entry) orphans.push({ entryId: id, name: st.blocked[id].name, ruleCount: entryRules.length, programs })
  }
  await saveState()
}

/** After a rescan, adds rules for executables that appeared in blocked folders (e.g. a game update). */
export async function healBlocked(): Promise<number> {
  if (!isElevated()) return 0
  const st = await loadState()
  let healed = 0
  for (const [id, record] of Object.entries(st.blocked)) {
    const entry = getEntry(id)
    if (!entry) continue
    const plan = await planPrograms(entry, allEntries())
    const known = new Set(record.programs.map(pathKey))
    if (!plan.programs.some((p) => !known.has(pathKey(p)))) continue
    try {
      record.ruleCount = await applyBlock(entry, plan.programs)
      record.programs = plan.programs
      healed++
    } catch {
      /* leave the existing rules in place */
    }
  }
  if (healed > 0) await saveState()
  return healed
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e))

export async function block(id: string): Promise<ActionResult> {
  const entry = getEntry(id)
  if (!entry) return { ok: false, error: 'This program is no longer in the library.' }
  if (!isElevated()) return { ok: false, error: 'Blocking needs administrator rights. Restart Internet Blocker as administrator.' }
  try {
    const plan = await planPrograms(entry, allEntries())
    if (plan.programs.length === 0 && !entry.packageSid)
      return { ok: false, error: 'No program files were found to block for this entry.' }
    const ruleCount = await applyBlock(entry, plan.programs)
    const st = await loadState()
    st.blocked[id] = {
      name: entry.name,
      blockedAt: new Date().toISOString(),
      programs: plan.programs,
      packageSid: entry.packageSid,
      ruleCount
    }
    await saveState()
    const running = runningFor(entry, plan.programs, await listProcesses().catch(() => []))
    return { ok: true, ruleCount, running, skipped: plan.executables.filter((e) => e.protected).length }
  } catch (e) {
    return { ok: false, error: errorText(e) }
  }
}

export async function unblock(id: string): Promise<ActionResult> {
  if (!isElevated()) return { ok: false, error: 'Unblocking needs administrator rights. Restart Internet Blocker as administrator.' }
  try {
    await removeEntryRules([id])
    const st = await loadState()
    delete st.blocked[id]
    orphans = orphans.filter((o) => o.entryId !== id)
    await saveState()
    const entry = getEntry(id)
    const running = entry ? runningFor(entry, [], await listProcesses().catch(() => [])) : []
    return { ok: true, running }
  } catch (e) {
    return { ok: false, error: errorText(e) }
  }
}

export async function unblockAll(): Promise<ActionResult> {
  if (!isElevated()) return { ok: false, error: 'Unblocking needs administrator rights. Restart Internet Blocker as administrator.' }
  try {
    const removed = await clearAllRules()
    const st = await loadState()
    st.blocked = {}
    orphans = []
    await saveState()
    return { ok: true, ruleCount: removed }
  } catch (e) {
    return { ok: false, error: errorText(e) }
  }
}

export async function details(id: string): Promise<EntryDetails> {
  const entry = getEntry(id)
  if (!entry) throw new Error('Unknown entry')
  const plan = await planPrograms(entry, allEntries())
  const st = await loadState()
  const running = runningFor(entry, plan.programs, await listProcesses().catch(() => []))
  return {
    id,
    executables: plan.executables,
    truncated: plan.truncated,
    running,
    ruleCount: st.blocked[id]?.ruleCount ?? 0,
    packageRule: !!entry.packageSid
  }
}

export async function restart(id: string): Promise<ActionResult> {
  const entry = getEntry(id)
  if (!entry) return { ok: false, error: 'This program is no longer in the library.' }
  try {
    const plan = await planPrograms(entry, allEntries())
    const { restarted } = await restartProgram(entry, plan.programs)
    return restarted > 0 ? { ok: true, message: `Restarted ${entry.name}.` } : { ok: true, message: `${entry.name} is not running.` }
  } catch (e) {
    return { ok: false, error: errorText(e) }
  }
}

interface VersionInfo {
  ProductName?: string | null
  FileDescription?: string | null
  CompanyName?: string | null
  ProductVersion?: string | null
}

export async function addCustom(exe: string, category: Category): Promise<LibraryEntry> {
  const reason = protectedReason(exe)
  if (reason) throw new Error(`${basename(exe)} can't be blocked: ${reason.toLowerCase()}.`)
  let info: VersionInfo = {}
  try {
    info = await runCommand<VersionInfo>(
      `(Get-Item -LiteralPath ${psQuote(exe)}).VersionInfo | Select-Object ProductName, FileDescription, CompanyName, ProductVersion | ConvertTo-Json -Compress`
    )
  } catch {
    /* fall back to the file name */
  }
  const id = `custom:${createHash('sha1').update(exe.toLowerCase()).digest('hex').slice(0, 16)}`
  const existing = getEntry(id)
  if (existing) return toPublic(existing)
  const entry: ScannedEntry = {
    id,
    name: info.FileDescription?.trim() || info.ProductName?.trim() || basename(exe, '.exe'),
    category,
    source: 'custom',
    publisher: info.CompanyName?.trim() || undefined,
    version: info.ProductVersion?.trim() || undefined,
    installLocation: dirname(exe),
    mainExe: exe,
    scope: 'exe',
    installDate: new Date().toISOString().slice(0, 10),
    iconSource: exe
  }
  const st = await loadState()
  st.custom.push(entry)
  custom = st.custom
  await saveState()
  return toPublic(entry)
}

export async function removeCustom(id: string): Promise<void> {
  const st = await loadState()
  if (st.blocked[id]) {
    const res = await unblock(id)
    if (!res.ok) throw new Error(res.error)
  }
  st.custom = st.custom.filter((e) => e.id !== id)
  custom = st.custom
  await saveState()
}
