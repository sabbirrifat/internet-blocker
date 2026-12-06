import { spawn } from 'node:child_process'
import type { RunningProcess, ScannedEntry } from '@shared/types'
import { isInside, pathKey } from './paths'
import { runCommand } from './powershell'

type RawProcess = { pid: number; name: string; path: string }

export async function listProcesses(): Promise<RunningProcess[]> {
  const raw = await runCommand<RawProcess[] | RawProcess>(
    "ConvertTo-Json -Compress -InputObject @(Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path } | ForEach-Object { @{ pid = $_.Id; name = $_.ProcessName; path = $_.Path } })"
  )
  return Array.isArray(raw) ? raw : raw ? [raw] : []
}

/** Processes started from the entry's program files. */
export function runningFor(entry: ScannedEntry, programs: string[], processes: RunningProcess[]): RunningProcess[] {
  const keys = new Set(programs.map(pathKey))
  if (entry.mainExe) keys.add(pathKey(entry.mainExe))
  return processes.filter(
    (p) =>
      keys.has(pathKey(p.path)) ||
      (entry.scope === 'folder' && entry.installLocation !== undefined && isInside(p.path, entry.installLocation))
  )
}

function taskkill(pids: number[], force: boolean): Promise<void> {
  if (pids.length === 0) return Promise.resolve()
  const args = [...(force ? ['/F', '/T'] : []), ...pids.flatMap((pid) => ['/PID', String(pid)])]
  return new Promise((resolve) => {
    const child = spawn('taskkill', args, { windowsHide: true })
    child.on('close', () => resolve())
    child.on('error', () => resolve())
  })
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** Opens something through Explorer so it starts without administrator rights. */
function launchUnelevated(target: string): void {
  const child = spawn('explorer.exe', [target], { detached: true, stdio: 'ignore', windowsHide: false })
  child.unref()
}

/**
 * Closes the program (politely first, then forcefully) and starts it again, so
 * connections it opened before it was blocked are dropped.
 */
export async function restartProgram(entry: ScannedEntry, programs: string[]): Promise<{ restarted: number }> {
  const running = runningFor(entry, programs, await listProcesses())
  if (running.length === 0) return { restarted: 0 }

  const mainKey = entry.mainExe ? pathKey(entry.mainExe) : undefined
  const relaunchExe = running.find((p) => pathKey(p.path) === mainKey)?.path ?? entry.mainExe ?? running[0].path

  await taskkill(running.map((p) => p.pid), false)
  for (let i = 0; i < 10; i++) {
    await sleep(400)
    const still = runningFor(entry, programs, await listProcesses())
    if (still.length === 0) break
    if (i === 9) await taskkill(still.map((p) => p.pid), true)
  }
  await sleep(700)

  if (entry.launchUri) launchUnelevated(entry.launchUri)
  else if (entry.aumid) launchUnelevated(`shell:AppsFolder\\${entry.aumid}`)
  else launchUnelevated(relaunchExe)
  return { restarted: running.length }
}
