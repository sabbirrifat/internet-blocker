import { useState } from 'react'
import { motion } from 'motion/react'
import type { LibraryEntry } from '@shared/types'
import { cn, hueOf } from '../lib/utils'

function initials(name: string): string {
  return name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

export function LetterAvatar({ name, className }: { name: string; className?: string }): React.JSX.Element {
  const h = hueOf(name)
  return (
    <div
      className={cn('flex size-full items-center justify-center rounded-[28%] font-semibold text-white shadow-lg', className)}
      style={{ background: `linear-gradient(140deg, hsl(${h} 80% 60%), hsl(${(h + 45) % 360} 75% 40%))`, fontSize: '0.4em' }}
    >
      <span style={{ fontSize: 'inherit' }}>{initials(name) || '?'}</span>
    </div>
  )
}

interface AppIconProps {
  entry: LibraryEntry
  size?: number
  glow?: boolean
  className?: string
  layoutId?: string
  dimmed?: boolean
}

/** Program icon with a soft colour glow behind it, falling back to a lettered tile. */
export function AppIcon({ entry, size = 48, glow = true, className, layoutId, dimmed }: AppIconProps): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  const showImage = !!entry.iconUrl && !failed
  return (
    <motion.div
      layoutId={layoutId}
      className={cn('relative shrink-0', className)}
      style={{ width: size, height: size, fontSize: size }}
    >
      {glow && showImage && (
        <img
          src={entry.iconUrl}
          alt=""
          aria-hidden
          draggable={false}
          className="pointer-events-none absolute inset-0 size-full scale-110 object-contain opacity-55 blur-xl saturate-150"
        />
      )}
      {showImage ? (
        <img
          src={entry.iconUrl}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          className={cn(
            'relative size-full object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.5)] transition-[filter] duration-500',
            dimmed && 'grayscale-[65%] brightness-75'
          )}
        />
      ) : (
        <LetterAvatar name={entry.name} className={cn(dimmed && 'grayscale-[65%] brightness-75')} />
      )}
    </motion.div>
  )
}

/** Poster made from the icon when a game has no portrait artwork. */
export function GeneratedPoster({
  entry,
  art,
  className
}: {
  entry: LibraryEntry
  art?: string
  className?: string
}): React.JSX.Element {
  const h = hueOf(entry.name)
  const picture = art ?? entry.iconUrl
  return (
    <div
      className={cn('relative size-full overflow-hidden', className)}
      style={{ background: `linear-gradient(165deg, hsl(${h} 55% 24%), hsl(${(h + 40) % 360} 45% 7%))` }}
    >
      {picture && (
        <img
          src={picture}
          alt=""
          aria-hidden
          draggable={false}
          className="absolute inset-0 size-full scale-[1.8] object-cover opacity-60 blur-3xl saturate-[1.8]"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-white/[0.06] via-transparent to-black/70" />
      <div className="absolute inset-x-0 top-[22%] flex justify-center">
        {art ? (
          <img
            src={art}
            alt=""
            draggable={false}
            className="w-[62%] rounded-2xl object-contain shadow-[0_20px_50px_rgba(0,0,0,0.55)] ring-1 ring-white/10"
          />
        ) : (
          <AppIcon entry={entry} size={88} glow={false} />
        )}
      </div>
    </div>
  )
}

/** Portrait (2:3) game art; square store art and missing art become a generated poster. */
export function Poster({
  entry,
  className,
  layoutId,
  dimmed
}: {
  entry: LibraryEntry
  className?: string
  layoutId?: string
  dimmed?: boolean
}): React.JSX.Element {
  const [failed, setFailed] = useState(false)
  const [square, setSquare] = useState(false)
  const useCover = !!entry.coverUrl && !failed && !square
  return (
    <motion.div
      layoutId={layoutId}
      className={cn(
        'relative size-full overflow-hidden transition-[filter] duration-500',
        dimmed && 'grayscale-[75%] brightness-[0.7]',
        className
      )}
    >
      {useCover ? (
        <img
          src={entry.coverUrl}
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          onLoad={(e) => {
            const img = e.currentTarget
            if (img.naturalWidth / img.naturalHeight > 0.8) setSquare(true)
          }}
          className="size-full object-cover"
        />
      ) : (
        <GeneratedPoster entry={entry} art={square ? entry.coverUrl : undefined} />
      )}
    </motion.div>
  )
}
