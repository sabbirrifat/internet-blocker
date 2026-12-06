import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { LibraryEntry, Source } from '@shared/types'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export function formatBytes(bytes: number | undefined): string | undefined {
  if (!bytes || bytes <= 0) return undefined
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`
}

export function formatDate(iso: string | undefined): string | undefined {
  if (!iso) return undefined
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

export function formatRelative(iso: string | null | undefined): string {
  if (!iso) return 'never'
  const diff = (new Date(iso).getTime() - Date.now()) / 1000
  const abs = Math.abs(diff)
  if (abs < 45) return 'just now'
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour')
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day')
  return formatDate(iso) ?? ''
}

export const SOURCE_META: Record<Source, { label: string; color: string }> = {
  steam: { label: 'Steam', color: '#66c0f4' },
  epic: { label: 'Epic Games', color: '#f5f5f5' },
  gog: { label: 'GOG', color: '#c084fc' },
  xbox: { label: 'Xbox', color: '#4ade80' },
  ubisoft: { label: 'Ubisoft', color: '#60a5fa' },
  ea: { label: 'EA', color: '#ff5a5a' },
  battlenet: { label: 'Battle.net', color: '#38bdf8' },
  riot: { label: 'Riot Games', color: '#ff4655' },
  rockstar: { label: 'Rockstar', color: '#fcaf17' },
  store: { label: 'Microsoft Store', color: '#7dd3fc' },
  registry: { label: 'Desktop app', color: '#a5b4fc' },
  startmenu: { label: 'Desktop app', color: '#a5b4fc' },
  custom: { label: 'Added by you', color: '#f0abfc' },
  gamebar: { label: 'Game Bar', color: '#4ade80' }
}

/** Removes version noise from uninstall names: "7-Zip 25.00 (x64)" → "7-Zip". */
export function displayName(entry: LibraryEntry): string {
  const cleaned = entry.name
    .replace(/\s*\((x64|x86|64-bit|32-bit|user|machine)\)\s*/gi, ' ')
    .replace(/\s+version\s+[\d.]+.*$/i, '')
    .replace(/\s+v?\d+(\.\d+){1,3}[a-z0-9-]*\s*$/i, '')
    .replace(/\s+x64\s*$/i, '')
    .trim()
  return cleaned.length > 1 ? cleaned : entry.name
}

/** Stable hue from a string, for generated avatars and posters. */
export function hueOf(text: string): number {
  let h = 0
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 360
  return h
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString()} ${n === 1 ? one : many}`
}
