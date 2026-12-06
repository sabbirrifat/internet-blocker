import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Globe, Loader2, ShieldBan, ShieldCheck } from 'lucide-react'
import { cn, formatRelative } from '../lib/utils'

interface BlockToggleProps {
  name: string
  blocked: boolean
  pending: 'block' | 'unblock' | null
  canChange: boolean
  ruleCount: number
  blockedAt?: string
  onChange: (block: boolean) => void
  onNeedAdmin: () => void
}

/** The main control of the details page: emblem, status text and an Online / Offline segmented switch. */
export function BlockToggle({ name, blocked, pending, canChange, ruleCount, blockedAt, onChange, onNeedAdmin }: BlockToggleProps): React.JSX.Element {
  // Each change of state sends a ripple out of the emblem.
  const [ripples, setRipples] = useState(0)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setRipples((r) => r + 1)
  }, [blocked])

  const busy = pending !== null

  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-3xl p-6 glass transition-colors duration-700',
        blocked ? 'border-rose-400/25' : 'border-emerald-400/20'
      )}
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full blur-3xl"
        animate={{ backgroundColor: blocked ? 'rgba(251,113,133,0.22)' : 'rgba(52,211,153,0.18)' }}
        transition={{ duration: 0.8 }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -bottom-32 right-0 size-72 rounded-full blur-3xl"
        animate={{ backgroundColor: blocked ? 'rgba(244,63,94,0.10)' : 'rgba(59,130,246,0.10)' }}
        transition={{ duration: 0.8 }}
      />

      <div className="relative flex flex-wrap items-center gap-6">
        {/* Emblem */}
        <div className="relative flex size-[92px] shrink-0 items-center justify-center">
          {Array.from({ length: 3 }).map((_, i) => (
            <motion.span
              key={`${ripples}-${i}`}
              className={cn('absolute inset-0 rounded-full border-2', blocked ? 'border-rose-400/60' : 'border-emerald-400/60')}
              initial={{ scale: 1, opacity: ripples === 0 ? 0 : 0.7 }}
              animate={{ scale: 2.3, opacity: 0 }}
              transition={{ duration: 1.4, delay: i * 0.18, ease: 'easeOut' }}
            />
          ))}
          <motion.div
            className={cn(
              'relative flex size-full items-center justify-center rounded-full ring-1',
              blocked
                ? 'bg-[radial-gradient(circle_at_30%_25%,#fb7185,#9f1239)] ring-rose-300/40 shadow-[0_0_40px_-4px_rgba(251,113,133,0.6)]'
                : 'bg-[radial-gradient(circle_at_30%_25%,#34d399,#065f46)] ring-emerald-300/40 shadow-[0_0_40px_-4px_rgba(52,211,153,0.55)]'
            )}
            animate={{ scale: busy ? [1, 0.94, 1] : 1 }}
            transition={busy ? { duration: 1.1, repeat: Infinity } : { type: 'spring', stiffness: 300, damping: 15 }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={blocked ? 'blocked' : 'online'}
                initial={{ scale: 0.3, rotate: -90, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                exit={{ scale: 0.3, rotate: 90, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 380, damping: 18 }}
              >
                {blocked ? <ShieldBan className="size-10 text-white" strokeWidth={1.8} /> : <Globe className="size-10 text-white" strokeWidth={1.8} />}
              </motion.span>
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Text */}
        <div className="min-w-[220px] flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/45">Internet access</div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={blocked ? 'b' : 'o'}
              initial={{ y: 10, opacity: 0, filter: 'blur(4px)' }}
              animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
              exit={{ y: -10, opacity: 0, filter: 'blur(4px)' }}
              transition={{ duration: 0.25 }}
            >
              <div className={cn('mt-1 text-[28px] font-semibold tracking-tight', blocked ? 'text-rose-200' : 'text-emerald-200')}>
                {blocked ? 'Blocked' : 'Allowed'}
              </div>
              <p className="mt-1 max-w-md text-[13.5px] leading-relaxed text-white/55">
                {blocked
                  ? `${name} is offline. It can't reach the internet or other devices on your network.`
                  : `${name} can connect to the internet normally.`}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Segmented switch */}
        <div
          role="radiogroup"
          aria-label="Internet access"
          className={cn('relative grid h-14 w-[300px] grid-cols-2 rounded-2xl bg-black/30 p-1.5 ring-1 ring-white/10', !canChange && 'opacity-60')}
        >
          {(['online', 'offline'] as const).map((option) => {
            const active = (option === 'offline') === blocked
            const Icon = option === 'online' ? ShieldCheck : ShieldBan
            const pendingHere = (option === 'offline' && pending === 'block') || (option === 'online' && pending === 'unblock')
            return (
              <button
                key={option}
                role="radio"
                aria-checked={active}
                disabled={busy}
                onClick={() => {
                  if (active || busy) return
                  if (!canChange) return onNeedAdmin()
                  onChange(option === 'offline')
                }}
                className={cn(
                  'relative z-10 flex items-center justify-center gap-2 rounded-xl text-[13.5px] font-semibold transition-colors duration-300',
                  active ? 'text-white' : 'text-white/45 hover:text-white/80',
                  busy && 'cursor-wait'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="block-thumb"
                    className={cn(
                      'absolute inset-0 -z-10 rounded-xl',
                      option === 'offline'
                        ? 'bg-gradient-to-b from-rose-400 to-rose-600 shadow-[0_8px_24px_-6px_rgba(244,63,94,0.7)]'
                        : 'bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-[0_8px_24px_-6px_rgba(16,185,129,0.7)]'
                    )}
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                {pendingHere ? <Loader2 className="size-4 animate-spin" /> : <Icon className="size-4" />}
                {option === 'online' ? 'Online' : 'Offline'}
              </button>
            )
          })}
        </div>
      </div>

      <div className="relative mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/[0.06] pt-4 text-[12px] text-white/45">
        {!canChange ? (
          <span>
            Changing this needs administrator rights.{' '}
            <button onClick={onNeedAdmin} className="font-medium text-violet-300 underline-offset-2 hover:underline">
              Restart as administrator
            </button>
          </span>
        ) : busy ? (
          <span>{pending === 'block' ? 'Adding Windows Firewall rules…' : 'Removing Windows Firewall rules…'}</span>
        ) : blocked ? (
          <>
            <span className="text-rose-300/80">{ruleCount} firewall rules active</span>
            {blockedAt && <span>Blocked {formatRelative(blockedAt)}</span>}
          </>
        ) : (
          <span>Switch to Offline to cut this program off from the internet.</span>
        )}
      </div>
    </section>
  )
}
