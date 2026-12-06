import { Loader2 } from 'lucide-react'
import type { Source } from '@shared/types'
import { cn, SOURCE_META } from '../lib/utils'

export type EntryStatus = 'online' | 'blocked' | 'blocking' | 'unblocking'

export function StatusPill({ status, className }: { status: EntryStatus; className?: string }): React.JSX.Element {
  if (status === 'blocking' || status === 'unblocking') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/70 ring-1 ring-white/10',
          className
        )}
      >
        <Loader2 className="size-3 animate-spin" />
        {status === 'blocking' ? 'Blocking…' : 'Restoring…'}
      </span>
    )
  }
  const blocked = status === 'blocked'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1',
        blocked ? 'bg-blocked-soft text-rose-300 ring-rose-400/25' : 'bg-online-soft text-emerald-300 ring-emerald-400/20',
        className
      )}
    >
      <StatusDot blocked={blocked} />
      {blocked ? 'Offline' : 'Online'}
    </span>
  )
}

export function StatusDot({ blocked, className }: { blocked: boolean; className?: string }): React.JSX.Element {
  return (
    <span className={cn('relative inline-flex size-1.5', className)}>
      {!blocked && <span className="absolute inset-0 rounded-full bg-emerald-400 animate-pulse-ring" />}
      <span className={cn('relative size-1.5 rounded-full', blocked ? 'bg-rose-400' : 'bg-emerald-400')} />
    </span>
  )
}

export function SourceBadge({ source, className }: { source: Source; className?: string }): React.JSX.Element {
  const meta = SOURCE_META[source]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-black/35 px-2 py-0.5 text-[10.5px] font-medium text-white/80 ring-1 ring-white/10 backdrop-blur-md',
        className
      )}
    >
      <span className="size-1.5 rounded-full" style={{ background: meta.color }} />
      {meta.label}
    </span>
  )
}
