// Types shared by the main process, the preload bridge and the renderer.

export type Category = 'app' | 'game'

export type Source =
  | 'registry'
  | 'store'
  | 'startmenu'
  | 'custom'
  | 'steam'
  | 'epic'
  | 'gog'
  | 'xbox'
  | 'ubisoft'
  | 'ea'
  | 'battlenet'
  | 'riot'
  | 'rockstar'
  | 'gamebar'

/** How much of the program's folder a block covers. */
export type BlockScope = 'folder' | 'exe'

export interface LibraryEntry {
  /** Stable id, e.g. `steam:1042420`, `reg:HKLM64:{GUID}`, `appx:<PFN>`, `custom:<hash>`. */
  id: string
  name: string
  category: Category
  source: Source
  publisher?: string
  version?: string
  /** Folder whose executables are blocked. */
  installLocation?: string
  /** Best guess at the program's main executable. */
  mainExe?: string
  scope: BlockScope
  sizeBytes?: number
  /** ISO date (yyyy-mm-dd). */
  installDate?: string
  /** Runtimes, drivers, SDKs and similar: hidden unless the user asks for them. */
  isSystem?: boolean

  // Store / packaged apps
  packageFamilyName?: string
  /** AppContainer SID used for package firewall rules. */
  packageSid?: string
  /** Application user model id, used to relaunch Store apps. */
  aumid?: string

  // Launchers
  launchUri?: string
  steamAppId?: string

  /** `ib://` URLs the renderer can show. */
  iconUrl?: string
  coverUrl?: string
  heroUrl?: string
}

/** Main-process-only fields: absolute paths of artwork, never sent to the renderer. */
export interface ScannedEntry extends LibraryEntry {
  iconSource?: string
  coverPath?: string
  heroPath?: string
}

export interface BlockInfo {
  blockedAt: string
  ruleCount: number
}

/** Firewall rules in our group whose entry the app no longer knows. */
export interface OrphanRule {
  entryId: string
  name: string
  ruleCount: number
  programs: string[]
}

export interface FirewallProfiles {
  domain: boolean
  private: boolean
  public: boolean
}

export interface LibrarySnapshot {
  entries: LibraryEntry[]
  scannedAt: string | null
  blocked: Record<string, BlockInfo>
  orphans: OrphanRule[]
  firewall: FirewallProfiles | null
}

export interface ScanProgress {
  phase: string
  apps: number
  games: number
  done: boolean
}

export interface ExecutableInfo {
  path: string
  protected: boolean
  reason?: string
}

export interface RunningProcess {
  pid: number
  name: string
  path: string
}

export interface EntryDetails {
  id: string
  executables: ExecutableInfo[]
  truncated: boolean
  running: RunningProcess[]
  ruleCount: number
  packageRule: boolean
}

export interface SystemInfo {
  isAdmin: boolean
  isPackaged: boolean
  appVersion: string
  windowsBuild: number
  mica: boolean
}

export interface Settings {
  showSystem: boolean
}

export type ActionResult =
  | { ok: true; ruleCount?: number; running?: RunningProcess[]; skipped?: number; message?: string }
  | { ok: false; error: string }

export interface InternetBlockerApi {
  library: {
    get(): Promise<LibrarySnapshot>
    rescan(): Promise<LibrarySnapshot>
    onProgress(callback: (progress: ScanProgress) => void): () => void
    onChanged(callback: (snapshot: LibrarySnapshot) => void): () => void
  }
  entry: {
    details(id: string): Promise<EntryDetails>
    openLocation(id: string): Promise<void>
  }
  firewall: {
    block(id: string): Promise<ActionResult>
    unblock(id: string): Promise<ActionResult>
    unblockAll(): Promise<ActionResult>
    removeOrphan(entryId: string): Promise<ActionResult>
  }
  process: {
    restart(id: string): Promise<ActionResult>
  }
  custom: {
    add(category: Category): Promise<LibraryEntry | null>
    remove(id: string): Promise<void>
  }
  system: {
    info(): Promise<SystemInfo>
    relaunchAsAdmin(): Promise<void>
    openFirewall(): Promise<void>
    getSettings(): Promise<Settings>
    setSettings(patch: Partial<Settings>): Promise<Settings>
  }
}
