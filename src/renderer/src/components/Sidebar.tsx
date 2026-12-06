import { motion } from 'motion/react'
import { Gamepad2, LayoutGrid, Settings2, ShieldBan, ShieldCheck, ShieldAlert, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { cn } from '../lib/utils'
import { useLibrary, visibleEntries } from '../store/library'
import { useRouter, type Route } from '../store/router'

interface NavItem {
  key: string
  label: string
  Icon: LucideIcon
  route: Route
  count?: number
  alert?: boolean
}

function isActive(item: NavItem, route: Route, fromLibrary: Route | undefined): boolean {
  const r = route.name === 'details' && fromLibrary ? fromLibrary : route
  if (item.route.name === 'library' && r.name === 'library') return item.route.category === r.category
  return item.route.name === r.name
}

export function Sidebar(): React.JSX.Element {
  const snapshot = useLibrary((s) => s.snapshot)
  const settings = useLibrary((s) => s.settings)
  const system = useLibrary((s) => s.system)
  const relaunchAsAdmin = useLibrary((s) => s.relaunchAsAdmin)
  const route = useRouter((s) => s.route)
  const history = useRouter((s) => s.history)
  const go = useRouter((s) => s.go)

  const counts = useMemo(() => {
    const visible = visibleEntries(snapshot, settings)
    return {
      apps: visible.filter((e) => e.category === 'app').length,
      games: visible.filter((e) => e.category === 'game').length,
      blocked: Object.keys(snapshot?.blocked ?? {}).length
    }
  }, [snapshot, settings])

  const items: NavItem[] = [
    { key: 'apps', label: 'Apps', Icon: LayoutGrid, route: { name: 'library', category: 'app' }, count: counts.apps },
    { key: 'games', label: 'Games', Icon: Gamepad2, route: { name: 'library', category: 'game' }, count: counts.games },
    { key: 'blocked', label: 'Blocked', Icon: ShieldBan, route: { name: 'blocked' }, count: counts.blocked, alert: counts.blocked > 0 },
    { key: 'settings', label: 'Settings', Icon: Settings2, route: { name: 'settings' } }
  ]
  // On a details page, keep the section it was opened from highlighted.
  const origin = [...history].reverse().find((r) => r.name !== 'details')

  return (
    <aside className="relative z-10 flex w-[236px] shrink-0 flex-col px-3 pb-3 pt-2">
      <div className="px-3 pb-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/30">Library</div>
      <nav className="flex flex-col gap-1">
        {items.map((item) => {
          const active = isActive(item, route, origin)
          return (
            <button
              key={item.key}
              onClick={() => go(item.route)}
              className={cn(
                'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors',
                active ? 'text-white' : 'text-white/55 hover:bg-white/[0.04] hover:text-white/90'
              )}
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute inset-0 rounded-xl bg-white/[0.075] shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                >
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-gradient-to-b from-violet-400 to-blue-400" />
                </motion.span>
              )}
              <item.Icon className={cn('relative size-[18px] transition-colors', active ? 'text-violet-300' : 'text-white/45 group-hover:text-white/70')} />
              <span className="relative flex-1 text-left">{item.label}</span>
              {item.count !== undefined && (
                <span
                  className={cn(
                    'relative min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] tabular-nums',
                    item.alert ? 'bg-rose-500/20 font-semibold text-rose-300' : 'text-white/35'
                  )}
                >
                  {item.count}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      <div className="flex-1" />

      <ProtectionCard blocked={counts.blocked} />

      {system && (
        <button
          onClick={() => !system.isAdmin && void relaunchAsAdmin()}
          className={cn(
            'mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[11.5px] transition',
            system.isAdmin ? 'cursor-default text-white/40' : 'text-amber-300/90 hover:bg-amber-400/10'
          )}
        >
          {system.isAdmin ? <ShieldCheck className="size-3.5 text-emerald-400/80" /> : <ShieldAlert className="size-3.5" />}
          {system.isAdmin ? 'Running as administrator' : 'Limited mode — click to elevate'}
        </button>
      )}
    </aside>
  )
}

function ProtectionCard({ blocked }: { blocked: number }): React.JSX.Element {
  const go = useRouter((s) => s.go)
  return (
    <button
      onClick={() => go({ name: 'blocked' })}
      className="group relative overflow-hidden rounded-2xl p-4 text-left glass transition hover:border-white/15"
    >
      <div
        className={cn(
          'absolute -right-10 -top-10 size-32 rounded-full blur-2xl transition-colors duration-700',
          blocked > 0 ? 'bg-rose-500/25' : 'bg-emerald-500/20'
        )}
      />
      <div className="relative flex items-center gap-3">
        <div
          className={cn(
            'flex size-10 items-center justify-center rounded-xl ring-1',
            blocked > 0 ? 'bg-rose-500/15 text-rose-300 ring-rose-400/25' : 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/20'
          )}
        >
          {blocked > 0 ? <ShieldBan className="size-5" /> : <ShieldCheck className="size-5" />}
        </div>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-white">
            {blocked > 0 ? `${blocked} offline` : 'All online'}
          </div>
          <div className="truncate text-[11.5px] text-white/45">
            {blocked > 0 ? (blocked === 1 ? 'program is blocked' : 'programs are blocked') : 'Nothing is blocked'}
          </div>
        </div>
      </div>
    </button>
  )
}
