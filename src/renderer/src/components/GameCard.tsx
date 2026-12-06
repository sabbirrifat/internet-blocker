import { useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { Loader2, WifiOff } from 'lucide-react'
import type { LibraryEntry } from '@shared/types'
import { cn, displayName } from '../lib/utils'
import { Poster } from './EntryArt'
import { SourceBadge, StatusDot, type EntryStatus } from './StatusPill'

/** Poster card with a 3D tilt and a light sheen that follow the cursor. */
export function GameCard({
  entry,
  status,
  onOpen
}: {
  entry: LibraryEntry
  status: EntryStatus
  onOpen: () => void
}): React.JSX.Element {
  const ref = useRef<HTMLButtonElement>(null)
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const spring = { stiffness: 220, damping: 18, mass: 0.6 }
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [9, -9]), spring)
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-11, 11]), spring)
  const blocked = status === 'blocked' || status === 'unblocking'
  const busy = status === 'blocking' || status === 'unblocking'

  return (
    <motion.button
      ref={ref}
      onClick={onOpen}
      onMouseMove={(e) => {
        const el = ref.current
        if (!el) return
        const r = el.getBoundingClientRect()
        px.set((e.clientX - r.left) / r.width - 0.5)
        py.set((e.clientY - r.top) / r.height - 0.5)
        el.style.setProperty('--x', `${e.clientX - r.left}px`)
        el.style.setProperty('--y', `${e.clientY - r.top}px`)
      }}
      onMouseLeave={() => {
        px.set(0)
        py.set(0)
      }}
      whileTap={{ scale: 0.97 }}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      className={cn(
        'group relative block aspect-[2/3] w-full overflow-hidden rounded-2xl bg-ink-850 text-left ring-1 ring-white/10',
        'shadow-[0_20px_45px_-22px_rgba(0,0,0,0.9)] transition-shadow duration-300 hover:shadow-[0_30px_60px_-25px_rgba(0,0,0,0.95)]',
        blocked && 'ring-rose-400/35'
      )}
    >
      <Poster entry={entry} layoutId={`poster-${entry.id}`} dimmed={blocked} className="absolute inset-0" />

      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-black/10" />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-0 mix-blend-overlay transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: 'radial-gradient(420px circle at var(--x, 50%) var(--y, 0%), rgba(255,255,255,0.35), transparent 45%)' }}
      />
      {blocked && <div className="absolute inset-0 shadow-[inset_0_0_0_1px_rgba(251,113,133,0.35),inset_0_-60px_80px_-40px_rgba(251,113,133,0.35)]" />}

      <div className="absolute inset-x-3 top-3 flex items-start justify-between">
        <SourceBadge source={entry.source} />
        {busy ? (
          <span className="flex size-6 items-center justify-center rounded-full bg-black/50 ring-1 ring-white/15 backdrop-blur-md">
            <Loader2 className="size-3.5 animate-spin text-white/80" />
          </span>
        ) : blocked ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/85 px-2 py-0.5 text-[10.5px] font-semibold text-white shadow-lg shadow-rose-900/40">
            <WifiOff className="size-3" /> Offline
          </span>
        ) : (
          <span className="flex size-6 items-center justify-center rounded-full bg-black/40 ring-1 ring-white/10 backdrop-blur-md">
            <StatusDot blocked={false} />
          </span>
        )}
      </div>

      <div className="absolute inset-x-3 bottom-3">
        <div className="line-clamp-2 text-[15px] font-semibold leading-tight tracking-[-0.01em] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
          {displayName(entry)}
        </div>
        {entry.publisher && <div className="mt-1 truncate text-[11.5px] text-white/55">{entry.publisher}</div>}
      </div>
    </motion.button>
  )
}
