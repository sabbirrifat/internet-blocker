// Heuristics that decide what is a game, what is a launcher and what is
// system plumbing (runtimes, drivers, SDKs) the user rarely wants to see.
import type { Source } from '@shared/types'

const SYSTEM_PATTERNS: RegExp[] = [
  /redistributable/i,
  /\bruntime\b/i,
  /visual c\+\+/i,
  /\bvc_?redist/i,
  /\.net (framework|runtime|desktop|host|core)/i,
  /microsoft \.net/i,
  /asp\.net/i,
  /\bsdk\b/i,
  /\bdrivers?\b/i,
  /\bhotfix\b/i,
  /security update/i,
  /^update for\b/i,
  /\bkb\d{6,}\b/i,
  /directx/i,
  /windows (software development kit|app certification kit|driver kit)/i,
  /webview2/i,
  /\bchipset\b/i,
  /\bprerequisites?\b/i,
  /\bbootstrapper\b/i,
  /extensibility component/i,
  /click-to-run (licensing|localization)/i,
  /update health tools/i,
  /\bpython [\d.]+ .*\b(launcher|test suite|documentation|core interpreter|pip bootstrap|tcl\/tk|standard library|executables|development libraries|utility scripts|add to path)\b/i,
  /^python launcher$/i,
  /^vs_/i,
  /\bwinrt intellisense\b/i,
  /\btargeting pack\b/i,
  /\bmanifest\b.*\bpack\b/i,
  /\bapphost\b/i,
  /\bshared framework\b/i,
  /\bpackage cache\b/i,
  /\bnvidia (physx|graphics driver|hd audio|usbc|frameview sdk)/i,
  /\bintel\(r\) (management engine|serial io|rapid storage|chipset|dynamic platform)/i,
  /\bamd (chipset|software: )/i
]

export function isSystemish(name: string, publisher?: string): boolean {
  if (SYSTEM_PATTERNS.some((re) => re.test(name))) return true
  if (publisher && /^microsoft/i.test(publisher) && /\b(tools?|components?|libraries|headers|templates|resources)\b/i.test(name))
    return true
  return false
}

const GAME_PUBLISHERS: { re: RegExp; source: Source }[] = [
  { re: /riot games/i, source: 'riot' },
  { re: /blizzard/i, source: 'battlenet' },
  { re: /electronic arts|\bea (games|sports|swiss)\b/i, source: 'ea' },
  { re: /ubisoft/i, source: 'ubisoft' },
  { re: /rockstar games/i, source: 'rockstar' },
  { re: /bethesda|activision|bungie|square enix|bandai namco|\bsega\b|capcom|konami|2k games|take-two/i, source: 'registry' },
  { re: /cd projekt|paradox interactive|wargaming|mihoyo|hoyoverse|cognosphere|garena|tencent games|netease games/i, source: 'registry' },
  { re: /krafton|supercell|roblox corporation|innersloth|re-logic|hello games|fromsoftware|larian|mojang|digital extremes|grinding gear|smilegate|pearl abyss|kakao games|nexon|ncsoft|gaijin/i, source: 'registry' }
]

/** Launchers, anti-cheat and companion tools that come from game publishers but are apps, not games. */
const LAUNCHER_PATTERNS: RegExp[] = [
  /launcher/i,
  /battle\.net/i,
  /riot client/i,
  /\bvanguard\b/i,
  /^ea app\b|^ea\b$|^origin\b/i,
  /ubisoft connect|\buplay\b/i,
  /social club/i,
  /^steam$/i,
  /gog galaxy/i,
  /\bxbox\b/i,
  /game ?bar/i,
  /anti-?cheat|easyanticheat|battleye|punkbuster|\bfaceit\b/i,
  /\boverlay\b/i,
  /\bstudio\b/i,
  /\bcompanion\b/i,
  /\bconnect\b/i,
  /\bupdater?\b/i,
  /\btools?\b/i
]

export function isLauncherLike(name: string): boolean {
  return LAUNCHER_PATTERNS.some((re) => re.test(name))
}

/** Returns the store/source for a game recognised by its publisher, or null when it is not a game. */
export function gamePublisherSource(name: string, publisher?: string): Source | null {
  if (!publisher) return null
  const match = GAME_PUBLISHERS.find((p) => p.re.test(publisher))
  if (!match) return null
  if (isLauncherLike(name)) return null
  return match.source
}

/** Store apps that are games but ship without a MicrosoftGame.config. */
export function looksLikeGame(name: string): boolean {
  if (isLauncherLike(name) || /^xbox$/i.test(name)) return false
  return /solitaire|minesweeper|mahjong|candy crush|minecraft|roblox|asphalt|\bchess\b|\bpuzzle\b|casual games|\bgames?$/i.test(name)
}

/** `20241005` → `2024-10-05`. */
export function parseInstallDate(raw: string | undefined | null): string | undefined {
  if (!raw) return undefined
  const m = raw.match(/^(\d{4})(\d{2})(\d{2})$/)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10)
}

/** Steam's tool/redistributable app ids that are not games. */
const STEAM_NON_GAMES = new Set(['228980', '1070560', '1391110', '1628350', '1493710', '2180100', '1826330', '961940', '1245040'])

export function isSteamNonGame(appId: string, name: string): boolean {
  return STEAM_NON_GAMES.has(appId) || /redistributable|steam linux runtime|proton|steamworks/i.test(name)
}
