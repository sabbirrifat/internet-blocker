import { motion } from 'motion/react'
import { Activity, RotateCw } from 'lucide-react'
import type { RunningProcess } from '@shared/types'
import { cn, plural } from '../lib/utils'

export function RunningBanner({
  name,
  running,
  blocked,
  restarting,
  onRestart
}: {
  name: string
  running: RunningProcess[]
  blocked: boolean
  restarting: boolean
  onRestart: () => void
}): React.JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, height: 0 }}
      animate={{ opacity: 1, y: 0, height: 'auto' }}
      exit={{ opacity: 0, y: -8, height: 0 }}
      className="overflow-hidden"
    >
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-amber-300/20 bg-[linear-gradient(110deg,rgba(251,191,36,0.12),rgba(251,191,36,0.03))] px-5 py-4">
        <div className="relative flex size-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
          <span className="absolute inset-0 rounded-xl bg-amber-400/20 animate-pulse-ring" />
          <Activity className="relative size-5" />
        </div>
        <div className="min-w-[240px] flex-1">
          <div className="text-[13.5px] font-semibold text-amber-100">
            {name} is running ({plural(running.length, 'process', 'processes')})
          </div>
          <div className="mt-0.5 text-[12.5px] text-amber-100/60">
            {blocked
              ? 'Connections it opened before the block stay open until it restarts.'
              : 'Restart it so it reconnects right away.'}
          </div>
        </div>
        <button
          onClick={onRestart}
          disabled={restarting}
          className={cn(
            'flex h-10 items-center gap-2 rounded-xl bg-amber-300 px-4 text-[13px] font-semibold text-amber-950 shadow-lg shadow-amber-900/30 transition hover:bg-amber-200 active:scale-[0.97]',
            restarting && 'cursor-wait opacity-80'
          )}
        >
          <RotateCw className={cn('size-4', restarting && 'animate-spin')} />
          {restarting ? 'Restarting…' : 'Restart now'}
        </button>
      </div>
    </motion.div>
  )
}
