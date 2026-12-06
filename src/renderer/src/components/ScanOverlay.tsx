import { useEffect } from 'react'
import { AnimatePresence, motion, useSpring, useTransform } from 'motion/react'
import type { ScanProgress } from '@shared/types'
import { LogoMark } from './LogoMark'

function Counter({ value }: { value: number }): React.JSX.Element {
  const spring = useSpring(0, { stiffness: 90, damping: 20 })
  const text = useTransform(spring, (v) => Math.round(v).toLocaleString())
  useEffect(() => spring.set(value), [spring, value])
  return <motion.span className="tabular-nums">{text}</motion.span>
}

const BLIPS = [
  { x: 22, y: 30, d: 0.2 },
  { x: 70, y: 22, d: 0.9 },
  { x: 78, y: 64, d: 1.6 },
  { x: 32, y: 74, d: 2.1 },
  { x: 55, y: 42, d: 1.2 },
  { x: 15, y: 55, d: 2.4 }
]

/** Radar sweep shown while the first library scan runs. */
export function ScanOverlay({ progress }: { progress: ScanProgress | null }): React.JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.5 } }}
      className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-ink-950/90 backdrop-blur-xl"
    >
      {/* Keeps the window draggable while the overlay covers the title bar. */}
      <div className="absolute inset-x-0 top-0 h-11 app-drag" />
      <div className="relative size-[260px]">
        {[1, 0.74, 0.48].map((s) => (
          <div key={s} className="absolute inset-0 m-auto rounded-full border border-violet-300/15" style={{ width: `${s * 100}%`, height: `${s * 100}%` }} />
        ))}
        <div className="absolute inset-0 m-auto h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <div className="absolute inset-0 m-auto h-full w-px bg-gradient-to-b from-transparent via-white/10 to-transparent" />
        <div
          className="absolute inset-0 rounded-full animate-sweep"
          style={{ background: 'conic-gradient(from 0deg, rgba(124,92,255,0.55), rgba(59,130,246,0.15) 18%, transparent 30%)', maskImage: 'radial-gradient(circle, black 0%, black 69%, transparent 70%)' }}
        />
        {BLIPS.map((b, i) => (
          <span key={i} className="absolute size-2" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
            <span className="absolute inset-0 rounded-full bg-sky-300 animate-blip" style={{ animationDelay: `${b.d}s` }} />
            <span className="absolute inset-[2px] rounded-full bg-sky-200/80" style={{ animation: `blip 2.6s ease-out ${b.d}s infinite` }} />
          </span>
        ))}
        <div className="absolute inset-0 m-auto flex size-20 items-center justify-center rounded-3xl bg-ink-900/80 ring-1 ring-white/10 shadow-[0_0_60px_rgba(124,92,255,0.45)]">
          <LogoMark className="size-12" />
        </div>
      </div>

      <h2 className="mt-10 text-[22px] font-semibold tracking-tight text-gradient">Scanning your PC</h2>
      <div className="mt-2 h-5 text-[13px] text-white/50">
        <AnimatePresence mode="wait">
          <motion.span key={progress?.phase ?? 'start'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} className="block">
            {progress?.phase ?? 'Getting ready'}…
          </motion.span>
        </AnimatePresence>
      </div>
      <div className="mt-7 flex gap-3">
        {[
          { label: 'Apps', value: progress?.apps ?? 0 },
          { label: 'Games', value: progress?.games ?? 0 }
        ].map((c) => (
          <div key={c.label} className="w-32 rounded-2xl px-4 py-3 text-center glass">
            <div className="text-[24px] font-semibold text-white">
              <Counter value={c.value} />
            </div>
            <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">{c.label}</div>
          </div>
        ))}
      </div>
    </motion.div>
  )
}
