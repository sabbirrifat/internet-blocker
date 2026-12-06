import { useRef } from 'react'
import { ChevronRight } from 'lucide-react'
import type { LibraryEntry } from '@shared/types'
import { cn, displayName, formatBytes, SOURCE_META } from '../lib/utils'
import { AppIcon } from './EntryArt'
import { StatusPill, type EntryStatus } from './StatusPill'

interface CardProps {
  entry: LibraryEntry
  status: EntryStatus
  onOpen: () => void
}

/** Tracks the cursor in CSS variables for the spotlight glow, without re-rendering. */
function useSpotlight<T extends HTMLElement>(): {
  ref: React.RefObject<T | null>
  onMouseMove: (e: React.MouseEvent<T>) => void
} {
  const ref = useRef<T>(null)
  return {
    ref,
    onMouseMove: (e) => {
      const el = ref.current
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--x', `${e.clientX - r.left}px`)
      el.style.setProperty('--y', `${e.clientY - r.top}px`)
    }
  }
}

export function AppCard({ entry, status, onOpen }: CardProps): React.JSX.Element {
  const spot = useSpotlight<HTMLButtonElement>()
  const blocked = status === 'blocked' || status === 'unblocking'
  return (
    <button
      ref={spot.ref}
      onMouseMove={spot.onMouseMove}
      onClick={onOpen}
      className={cn(
        'group relative flex w-full flex-col overflow-hidden rounded-2xl p-4 text-left transition duration-300 ease-[var(--ease-spring)] glass',
        'hover:-translate-y-1 hover:border-white/15 hover:shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)] active:scale-[0.985]',
        blocked && 'border-rose-400/20 bg-[linear-gradient(180deg,rgba(251,113,133,0.08),rgba(251,113,133,0.02))]'
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background: `radial-gradient(260px circle at var(--x, 50%) var(--y, 50%), ${
            blocked ? 'rgba(251,113,133,0.14)' : 'rgba(124,92,255,0.16)'
          }, transparent 65%)`
        }}
      />
      <div className="relative flex items-start justify-between">
        <AppIcon entry={entry} size={52} layoutId={`icon-${entry.id}`} dimmed={blocked} />
        <StatusPill status={status} />
      </div>
      <div className="relative mt-4 min-w-0">
        <div className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-white/95">{displayName(entry)}</div>
        <div className="mt-0.5 truncate text-[12px] text-white/45">{entry.publisher ?? SOURCE_META[entry.source].label}</div>
      </div>
      <div className="relative mt-3 flex items-center justify-between text-[11px] text-white/35">
        <span>{SOURCE_META[entry.source].label}</span>
        <span>{formatBytes(entry.sizeBytes) ?? ''}</span>
      </div>
    </button>
  )
}

export function AppRow({ entry, status, onOpen }: CardProps): React.JSX.Element {
  const blocked = status === 'blocked' || status === 'unblocking'
  return (
    <button
      onClick={onOpen}
      className={cn(
        'group flex w-full items-center gap-4 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.045]',
        blocked && 'bg-rose-500/[0.04]'
      )}
    >
      <AppIcon entry={entry} size={36} glow={false} layoutId={`icon-${entry.id}`} dimmed={blocked} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-medium text-white/90">{displayName(entry)}</div>
        <div className="truncate text-[11.5px] text-white/40">{entry.publisher ?? SOURCE_META[entry.source].label}</div>
      </div>
      <div className="hidden w-32 truncate text-[12px] text-white/35 lg:block">{SOURCE_META[entry.source].label}</div>
      <div className="w-20 text-right text-[12px] tabular-nums text-white/35">{formatBytes(entry.sizeBytes) ?? '—'}</div>
      <StatusPill status={status} className="w-[92px] justify-center" />
      <ChevronRight className="size-4 text-white/25 transition group-hover:translate-x-0.5 group-hover:text-white/60" />
    </button>
  )
}
