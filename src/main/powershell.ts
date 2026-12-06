import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app } from 'electron'

const POWERSHELL = join(
  process.env.SystemRoot ?? 'C:\\Windows',
  'System32',
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe'
)

export function resourcesDir(): string {
  return app.isPackaged ? process.resourcesPath : join(app.getAppPath(), 'resources')
}

export function scriptPath(name: string): string {
  return join(resourcesDir(), 'scripts', name)
}

interface RunOptions {
  args?: Record<string, string | boolean | undefined>
  payload?: unknown
  timeoutMs?: number
}

function run(argv: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(POWERSHELL, argv, { windowsHide: true })
    const out: Buffer[] = []
    const err: Buffer[] = []
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error(`PowerShell timed out after ${timeoutMs} ms`))
    }, timeoutMs)
    child.stdout.on('data', (d: Buffer) => out.push(d))
    child.stderr.on('data', (d: Buffer) => err.push(d))
    child.on('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      const stdout = Buffer.concat(out).toString('utf8').trim()
      if (code !== 0) {
        const stderr = Buffer.concat(err).toString('utf8').trim()
        reject(new Error(stderr || stdout || `PowerShell exited with code ${code}`))
        return
      }
      resolve(stdout)
    })
  })
}

/** Parses the last line that looks like JSON; scripts print exactly one. */
function parseJson<T>(stdout: string): T {
  const lines = stdout.split(/\r?\n/).filter((l) => l.trim().length > 0)
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim()
    if (line.startsWith('{') || line.startsWith('[')) return JSON.parse(line) as T
  }
  throw new Error(`PowerShell returned no JSON: ${stdout.slice(0, 400)}`)
}

/**
 * Runs one of the bundled scripts in resources/scripts. The payload is passed
 * through a temp file so long program lists never hit command-line limits.
 */
export async function runScript<T>(name: string, options: RunOptions = {}): Promise<T> {
  const argv = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', scriptPath(name)]
  for (const [key, value] of Object.entries(options.args ?? {})) {
    if (value === undefined || value === false) continue
    argv.push(`-${key}`)
    if (value !== true) argv.push(value)
  }
  let payloadFile: string | undefined
  if (options.payload !== undefined) {
    payloadFile = join(tmpdir(), `internet-blocker-${randomUUID()}.json`)
    await fs.writeFile(payloadFile, JSON.stringify(options.payload), 'utf8')
    argv.push('-PayloadPath', payloadFile)
  }
  try {
    return parseJson<T>(await run(argv, options.timeoutMs ?? 60_000))
  } finally {
    if (payloadFile) await fs.rm(payloadFile, { force: true })
  }
}

/** Runs an inline command and parses its JSON output. */
export async function runCommand<T>(command: string, timeoutMs = 30_000): Promise<T> {
  const script = `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $ErrorActionPreference = 'Stop'; ${command}`
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  const stdout = await run(['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded], timeoutMs)
  return parseJson<T>(stdout)
}

/** Single-quotes a value for PowerShell. */
export function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}
