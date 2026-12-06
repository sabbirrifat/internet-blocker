// A stand-in for window.api so the UI can run in a normal browser (`npm run web`).
// Everything here is fake: generated icons, posters and an in-memory block list.
import type {
  ActionResult,
  Category,
  EntryDetails,
  InternetBlockerApi,
  LibraryEntry,
  LibrarySnapshot,
  ScanProgress,
  Settings,
  Source
} from '@shared/types'
import { hueOf } from './utils'

const svgUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

function iconSvg(name: string): string {
  const h = hueOf(name)
  const letters = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},85%,62%)"/><stop offset="1" stop-color="hsl(${(h + 50) % 360},80%,42%)"/></linearGradient></defs>
<rect x="16" y="16" width="224" height="224" rx="56" fill="url(#g)"/>
<rect x="16" y="16" width="224" height="112" rx="56" fill="white" opacity="0.12"/>
<text x="128" y="152" font-family="Segoe UI, Arial" font-size="92" font-weight="700" fill="white" text-anchor="middle">${letters}</text></svg>`)
}

function posterSvg(name: string): string {
  const h = hueOf(name)
  const words = name.toUpperCase().split(' ')
  const lines: string[] = []
  for (const w of words) {
    const last = lines[lines.length - 1]
    if (last && (last + ' ' + w).length <= 12) lines[lines.length - 1] = `${last} ${w}`
    else lines.push(w)
  }
  const text = lines
    .map((l, i) => `<text x="300" y="${640 + i * 70}" font-family="Segoe UI, Arial" font-size="64" font-weight="800" fill="white" text-anchor="middle" letter-spacing="2">${l}</text>`)
    .join('')
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${h},70%,28%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360},60%,8%)"/></linearGradient>
<radialGradient id="sun" cx="0.5" cy="0.35" r="0.5"><stop offset="0" stop-color="hsl(${(h + 20) % 360},95%,70%)"/><stop offset="1" stop-color="hsl(${(h + 20) % 360},95%,70%)" stop-opacity="0"/></radialGradient>
</defs>
<rect width="600" height="900" fill="url(#bg)"/>
<circle cx="300" cy="320" r="260" fill="url(#sun)" opacity="0.9"/>
<path d="M0 560 L120 430 L210 500 L330 360 L450 480 L600 380 L600 900 L0 900Z" fill="hsl(${(h + 200) % 360},40%,10%)" opacity="0.85"/>
<path d="M0 640 L160 540 L300 610 L420 520 L600 600 L600 900 L0 900Z" fill="black" opacity="0.55"/>
${text}</svg>`)
}

function heroSvg(name: string): string {
  const h = hueOf(name)
  return svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="620" viewBox="0 0 1920 620">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},70%,30%)"/><stop offset="1" stop-color="hsl(${(h + 60) % 360},70%,12%)"/></linearGradient></defs>
<rect width="1920" height="620" fill="url(#bg)"/>
<circle cx="1400" cy="220" r="320" fill="hsl(${(h + 20) % 360},95%,65%)" opacity="0.35"/>
<path d="M0 420 L300 300 L620 380 L980 240 L1320 360 L1920 260 L1920 620 L0 620Z" fill="black" opacity="0.45"/></svg>`)
}

type Seed = [name: string, publisher: string, source: Source, category: Category, sizeGb: number]

const SEEDS: Seed[] = [
  ['Google Chrome', 'Google LLC', 'registry', 'app', 0.6],
  ['Discord', 'Discord Inc.', 'registry', 'app', 0.4],
  ['Spotify', 'Spotify AB', 'store', 'app', 0.3],
  ['Visual Studio Code', 'Microsoft Corporation', 'registry', 'app', 0.4],
  ['Slack', 'Slack Technologies', 'registry', 'app', 0.5],
  ['WhatsApp', 'WhatsApp Inc.', 'store', 'app', 0.3],
  ['Microsoft Edge', 'Microsoft Corporation', 'registry', 'app', 0.7],
  ['Zoom Workplace', 'Zoom Video Communications', 'registry', 'app', 0.3],
  ['Notion', 'Notion Labs', 'registry', 'app', 0.3],
  ['Figma', 'Figma, Inc.', 'registry', 'app', 0.2],
  ['Obsidian', 'Obsidian', 'registry', 'app', 0.3],
  ['VLC media player', 'VideoLAN', 'registry', 'app', 0.1],
  ['7-Zip', 'Igor Pavlov', 'registry', 'app', 0.01],
  ['OBS Studio', 'OBS Project', 'registry', 'app', 0.4],
  ['Telegram Desktop', 'Telegram FZ-LLC', 'registry', 'app', 0.2],
  ['Postman', 'Postman', 'registry', 'app', 0.5],
  ['Docker Desktop', 'Docker Inc.', 'registry', 'app', 2.1],
  ['Adobe Photoshop', 'Adobe Inc.', 'registry', 'app', 3.4],
  ['Microsoft Teams', 'Microsoft Corporation', 'store', 'app', 0.6],
  ['Steam', 'Valve Corporation', 'registry', 'app', 0.9],
  ['Epic Games Launcher', 'Epic Games, Inc.', 'registry', 'app', 0.8],
  ['OneDrive', 'Microsoft Corporation', 'registry', 'app', 0.3],
  ['Firefox', 'Mozilla', 'registry', 'app', 0.3],
  ['Brave', 'Brave Software', 'registry', 'app', 0.5],
  ['Blender', 'Blender Foundation', 'registry', 'app', 1.1],
  ['Audacity', 'Audacity Team', 'registry', 'app', 0.1],
  ['qBittorrent', 'The qBittorrent project', 'registry', 'app', 0.1],
  ['Netflix', 'Netflix, Inc.', 'store', 'app', 0.1],
  ['Neon Drift', 'Lumen Forge', 'steam', 'game', 64],
  ['Ashen Crown', 'Grey Tower Studio', 'steam', 'game', 48],
  ['Orbital Strike', 'Vector Nine', 'steam', 'game', 31],
  ['Skyline Rally', 'Torque Labs', 'xbox', 'game', 110],
  ['Echoes of Kaldor', 'Runebound', 'gog', 'game', 22],
  ['Pixel Harbor', 'Tiny Lantern', 'epic', 'game', 4],
  ['Frontline Zero', 'Ironclad', 'ea', 'game', 72],
  ['Arcane Duel', 'Mythic Bay', 'riot', 'game', 18],
  ['Starward', 'Halcyon', 'epic', 'game', 26],
  ['Rift Hunters', 'Blackwater', 'ubisoft', 'game', 55],
  ['Moonfall Saga', 'Silver Reed', 'battlenet', 'game', 40],
  ['Turbo League', 'Kinetic', 'epic', 'game', 25]
]

const entries: LibraryEntry[] = SEEDS.map(([name, publisher, source, category, sizeGb], i) => {
  const id = `mock:${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
  const folder = category === 'game' ? `D:\\Games\\${name}` : `C:\\Program Files\\${name}`
  return {
    id,
    name,
    category,
    source,
    publisher,
    version: `${(i % 7) + 1}.${(i * 3) % 10}.${i}`,
    installLocation: folder,
    mainExe: `${folder}\\${name.replace(/\s+/g, '')}.exe`,
    scope: 'folder',
    sizeBytes: Math.round(sizeGb * 1024 ** 3),
    installDate: new Date(Date.now() - i * 86400000 * 9).toISOString().slice(0, 10),
    iconUrl: iconSvg(name),
    coverUrl: category === 'game' && i % 6 !== 5 ? posterSvg(name) : undefined,
    heroUrl: category === 'game' ? heroSvg(name) : undefined,
    steamAppId: source === 'steam' ? String(1000 + i) : undefined
  }
})

const blocked: LibrarySnapshot['blocked'] = {
  'mock:discord': { blockedAt: new Date(Date.now() - 3600_000 * 5).toISOString(), ruleCount: 8 },
  'mock:arcane-duel': { blockedAt: new Date(Date.now() - 86400_000 * 2).toISOString(), ruleCount: 14 }
}
let settings: Settings = { showSystem: false }
const progressListeners = new Set<(p: ScanProgress) => void>()
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

const snapshot = (): LibrarySnapshot => ({
  entries,
  scannedAt: new Date().toISOString(),
  blocked: { ...blocked },
  orphans: [{ entryId: 'reg:HKLM64:OldTool', name: 'Old Sync Tool', ruleCount: 4, programs: ['C:\\Program Files\\OldTool\\sync.exe'] }],
  firewall: { domain: true, private: true, public: true }
})

async function simulateScan(): Promise<void> {
  const phases = ['Reading installed programs', 'Found your Steam library', 'Checked Epic Games', 'Looked at Microsoft Store apps', 'Matched Start menu shortcuts']
  const apps = entries.filter((e) => e.category === 'app').length
  const games = entries.length - apps
  for (let i = 0; i < phases.length; i++) {
    await sleep(650)
    const f = (i + 1) / phases.length
    progressListeners.forEach((l) => l({ phase: phases[i], apps: Math.round(apps * f), games: Math.round(games * f), done: false }))
  }
  await sleep(400)
}

function fakeDetails(id: string): EntryDetails {
  const e = entries.find((x) => x.id === id)!
  const base = e.installLocation!
  const exe = e.mainExe!
  const executables = [
    { path: exe, protected: false },
    { path: `${base}\\Update.exe`, protected: false },
    { path: `${base}\\crashpad_handler.exe`, protected: false },
    { path: `${base}\\resources\\helper.exe`, protected: false }
  ]
  return {
    id,
    executables,
    truncated: false,
    running: id === 'mock:discord' || id === 'mock:spotify' ? [{ pid: 4242, name: e.name, path: exe }] : [],
    ruleCount: blocked[id]?.ruleCount ?? 0,
    packageRule: e.source === 'store'
  }
}

export function createMockApi(): InternetBlockerApi {
  let first = true
  return {
    library: {
      async get() {
        if (first && new URLSearchParams(location.search).has('scan')) await simulateScan()
        else await sleep(350)
        first = false
        return snapshot()
      },
      async rescan() {
        await simulateScan()
        return snapshot()
      },
      onProgress(cb) {
        progressListeners.add(cb)
        return () => progressListeners.delete(cb)
      },
      onChanged() {
        return () => undefined
      }
    },
    entry: {
      async details(id) {
        await sleep(250)
        return fakeDetails(id)
      },
      async openLocation() {}
    },
    firewall: {
      async block(id): Promise<ActionResult> {
        await sleep(900)
        const d = fakeDetails(id)
        blocked[id] = { blockedAt: new Date().toISOString(), ruleCount: d.executables.length * 2 }
        return { ok: true, ruleCount: d.executables.length * 2, running: d.running, skipped: 0 }
      },
      async unblock(id): Promise<ActionResult> {
        await sleep(700)
        delete blocked[id]
        return { ok: true, running: [] }
      },
      async unblockAll(): Promise<ActionResult> {
        await sleep(900)
        for (const k of Object.keys(blocked)) delete blocked[k]
        return { ok: true }
      },
      async removeOrphan(): Promise<ActionResult> {
        await sleep(500)
        return { ok: true }
      }
    },
    process: {
      async restart(): Promise<ActionResult> {
        await sleep(1500)
        return { ok: true, message: 'Restarted.' }
      }
    },
    custom: {
      async add() {
        return null
      },
      async remove() {}
    },
    system: {
      async info() {
        return { isAdmin: !new URLSearchParams(location.search).has('limited'), isPackaged: false, appVersion: '1.0.0', windowsBuild: 22631, mica: false }
      },
      async relaunchAsAdmin() {},
      async openFirewall() {},
      async getSettings() {
        return settings
      },
      async setSettings(patch) {
        settings = { ...settings, ...patch }
        return settings
      }
    }
  }
}
