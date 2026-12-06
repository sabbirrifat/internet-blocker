import { forwardRef, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDownWideNarrow, Check, LayoutGrid, List, Search, X } from 'lucide-react'
import { cn } from '../lib/utils'

export const SearchBar = forwardRef<HTMLInputElement, { value: string; onChange: (v: string) => void; placeholder: string }>(
  function SearchBar({ value, onChange, placeholder }, ref) {
    return (
      <label className="group relative flex h-10 min-w-0 flex-1 items-center rounded-xl glass px-3 transition focus-within:border-violet-400/40 focus-within:bg-white/[0.06] focus-within:shadow-[0_0_0_4px_rgba(124,92,255,0.12)]">
        <Search className="size-4 shrink-0 text-white/40 transition group-focus-within:text-violet-300" />
        <input
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          spellCheck={false}
          className="ml-2.5 h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-white outline-none placeholder:text-white/35"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              onChange('')
              e.currentTarget.blur()
            }
          }}
        />
        {value ? (
          <button onClick={() => onChange('')} className="rounded-md p-1 text-white/40 hover:bg-white/10 hover:text-white" aria-label="Clear search">
            <X className="size-3.5" />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-sans text-[10.5px] text-white/35 sm:block">
            Ctrl F
          </kbd>
        )}
      </label>
    )
  }
)

export type Filter = 'all' | 'online' | 'blocked'

export function FilterChips({
  value,
  onChange,
  counts,
  groupId
}: {
  value: Filter
  onChange: (f: Filter) => void
  counts: Record<Filter, number>
  groupId: string
}): React.JSX.Element {
  const options: { key: Filter; label: string; dot?: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'online', label: 'Online', dot: 'bg-emerald-400' },
    { key: 'blocked', label: 'Blocked', dot: 'bg-rose-400' }
  ]
  return (
    <div className="flex h-10 items-center rounded-xl glass p-1">
      {options.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'relative flex h-full items-center gap-2 rounded-lg px-3 text-[12.5px] font-medium transition-colors',
            value === o.key ? 'text-white' : 'text-white/50 hover:text-white/80'
          )}
        >
          {value === o.key && (
            <motion.span
              layoutId={`filter-${groupId}`}
              className="absolute inset-0 rounded-lg bg-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            />
          )}
          {o.dot && <span className={cn('relative size-1.5 rounded-full', o.dot)} />}
          <span className="relative">{o.label}</span>
          <span className="relative tabular-nums text-white/35">{counts[o.key]}</span>
        </button>
      ))}
    </div>
  )
}

export type Sort = 'name' | 'recent' | 'size'

const SORTS: { key: Sort; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'recent', label: 'Recently installed' },
  { key: 'size', label: 'Size' }
]

export function SortMenu({ value, onChange }: { value: Sort; onChange: (s: Sort) => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2 rounded-xl glass px-3 text-[12.5px] font-medium text-white/70 transition hover:text-white"
      >
        <ArrowDownWideNarrow className="size-4 text-white/45" />
        {SORTS.find((s) => s.key === value)?.label}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 top-12 z-30 w-52 origin-top-right rounded-xl p-1.5 glass-strong shadow-2xl"
          >
            {SORTS.map((s) => (
              <button
                key={s.key}
                onClick={() => {
                  onChange(s.key)
                  setOpen(false)
                }}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] text-white/80 hover:bg-white/[0.07] hover:text-white"
              >
                {s.label}
                {value === s.key && <Check className="size-4 text-violet-300" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export type View = 'grid' | 'list'

export function ViewToggle({ value, onChange }: { value: View; onChange: (v: View) => void }): React.JSX.Element {
  return (
    <div className="flex h-10 items-center rounded-xl glass p-1">
      {(
        [
          { key: 'grid', Icon: LayoutGrid, label: 'Grid' },
          { key: 'list', Icon: List, label: 'List' }
        ] as const
      ).map(({ key, Icon, label }) => (
        <button
          key={key}
          aria-label={label}
          onClick={() => onChange(key)}
          className={cn(
            'relative flex h-full w-9 items-center justify-center rounded-lg transition-colors',
            value === key ? 'text-white' : 'text-white/40 hover:text-white/75'
          )}
        >
          {value === key && (
            <motion.span layoutId="view-toggle" className="absolute inset-0 rounded-lg bg-white/[0.09]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
          )}
          <Icon className="relative size-4" />
        </button>
      ))}
    </div>
  )
}
