import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { app } from 'electron'
import { psQuote, runCommand } from './powershell'

let elevated: boolean | null = null

/** True when the process runs with a High (administrator) integrity level. */
export function isElevated(): boolean {
  if (elevated !== null) return elevated
  try {
    const res = spawnSync('whoami', ['/groups'], { encoding: 'utf8', windowsHide: true })
    elevated = /S-1-16-12288|S-1-16-16384/.test(res.stdout ?? '')
  } catch {
    elevated = false
  }
  return elevated
}

/**
 * Starts an elevated copy of the app and quits this one once UAC was accepted.
 * In development it opens an elevated terminal running `npm run dev` instead.
 */
export async function relaunchAsAdmin(): Promise<boolean> {
  let command: string
  if (app.isPackaged) {
    const args = process.argv.slice(1).filter((a) => !a.startsWith('--relaunched'))
    const argList = [...args, '--relaunched'].map(psQuote).join(',')
    command = `Start-Process -FilePath ${psQuote(process.execPath)} -ArgumentList @(${argList}) -Verb RunAs; '{"ok":true}'`
  } else {
    const script = join(app.getAppPath(), 'scripts', 'dev-admin.ps1')
    command = `& ${psQuote(script)}; '{"ok":true}'`
  }
  try {
    app.releaseSingleInstanceLock()
    await runCommand<{ ok: boolean }>(command, 120_000)
    setTimeout(() => app.quit(), 300)
    return true
  } catch {
    // UAC was cancelled: keep running and take the lock back.
    app.requestSingleInstanceLock()
    return false
  }
}
