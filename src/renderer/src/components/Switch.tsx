import { motion } from 'motion/react'
import { cn } from '../lib/utils'

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }): React.JSX.Element {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative flex h-7 w-12 shrink-0 items-center rounded-full p-1 ring-1 transition-colors duration-300',
        checked ? 'justify-end bg-violet-500 ring-violet-300/40' : 'justify-start bg-white/10 ring-white/10'
      )}
    >
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className="size-5 rounded-full bg-white shadow-md" />
    </button>
  )
}
