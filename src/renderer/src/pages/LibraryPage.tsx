import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { motion } from 'motion/react'
import { Gamepad2, Plus, RefreshCw, SearchX } from 'lucide-react'
import type { Category, LibraryEntry } from '@shared/types'
import { AppCard, AppRow } from '../components/AppCard'
import { EmptyState } from '../components/EmptyState'
import { GameCard } from '../components/GameCard'
import type { EntryStatus } from '../components/StatusPill'
import { FilterChips, SearchBar, SortMenu, ViewToggle, type Filter } from '../components/Toolbar'
import { cn, displayName, plural } from '../lib/utils'
import { useLibrary, visibleEntries } from '../store/library'
import { useRouter } from '../store/router'
import { useUi } from '../store/ui'

const COPY: Record<Category, { title: string; noun: string; empty: string }> = {
  app: { title: 'Apps', noun: 'app', empty: 'No apps match your search.' },
  game: { title: 'Games', noun: 'game', empty: 'No games match your search.' }
}

export function LibraryPage({ category }: { category: Category }): React.JSX.Element {
  const snapshot = useLibrary((s) => s.snapshot)
  const settings = useLibrary((s) => s.settings)
  const pending = useLibrary((s) => s.pending)
  const status = useLibrary((s) => s.status)
  const scanning = useLibrary((s) => s.scanning)
  const rescan = useLibrary((s) => s.rescan)
  const addCustom = useLibrary((s) => s.addCustom)
  const navigate = useRouter((s) => s.navigate)
  const saveScroll = useRouter((s) => s.saveScroll)
  const ui = useUi((s) => s.library[category])
  const update = useUi((s) => s.update)

  const scrollRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const scrollKey = `library:${category}`
  // Coming back from a details page: skip the entrance animation so the shared icon/poster flies home cleanly.
  const returning = useRef(useRouter.getState().scroll[scrollKey] !== undefined).current

  // Restore the scroll position when coming back from a details page.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = useRouter.getState().scroll[scrollKey] ?? 0
    return () => {
      if (el) saveScroll(scrollKey, el.scrollTop)
    }
  }, [scrollKey, saveScroll])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const blocked = snapshot?.blocked ?? {}
  const all = useMemo(() => visibleEntries(snapshot, settings).filter((e) => e.category === category), [snapshot, settings, category])

  const counts = useMemo(() => {
    const b = all.filter((e) => blocked[e.id]).length
    return { all: all.length, blocked: b, online: all.length - b } satisfies Record<Filter, number>
  }, [all, blocked])

  const shown = useMemo(() => {
    const q = ui.query.trim().toLowerCase()
    const list = all.filter((e) => {
      if (ui.filter === 'blocked' && !blocked[e.id]) return false
      if (ui.filter === 'online' && blocked[e.id]) return false
      if (!q) return true
      return e.name.toLowerCase().includes(q) || (e.publisher ?? '').toLowerCase().includes(q)
    })
    const byName = (a: LibraryEntry, b: LibraryEntry): number => displayName(a).localeCompare(displayName(b), undefined, { sensitivity: 'base' })
    if (ui.sort === 'name') list.sort(byName)
    else if (ui.sort === 'size') list.sort((a, b) => (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0) || byName(a, b))
    else list.sort((a, b) => (b.installDate ?? '').localeCompare(a.installDate ?? '') || byName(a, b))
    return list
  }, [all, blocked, ui.query, ui.filter, ui.sort])

  const statusOf = (e: LibraryEntry): EntryStatus =>
    pending[e.id] === 'block' ? 'blocking' : pending[e.id] === 'unblock' ? 'unblocking' : blocked[e.id] ? 'blocked' : 'online'

  const open = (e: LibraryEntry): void => navigate({ name: 'details', id: e.id })
  const copy = COPY[category]
  const loading = status === 'loading' && !snapshot
  const view = category === 'game' ? 'grid' : ui.view

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1500px] px-8 pb-12">
        {/* Header */}
        <div className="flex items-end justify-between gap-4 pb-5 pt-5">
          <div>
            <motion.h1 layout="position" className="text-[30px] font-semibold tracking-[-0.025em] text-gradient">
              {copy.title}
            </motion.h1>
            <p className="mt-1 text-[13px] text-white/45">
              {loading ? 'Loading your library…' : `${plural(counts.all, copy.noun)} · ${counts.blocked} blocked`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => void rescan()}
              disabled={scanning}
              title="Rescan this PC"
              className="flex size-10 items-center justify-center rounded-xl text-white/60 glass transition hover:text-white disabled:cursor-wait"
            >
              <RefreshCw className={cn('size-4', scanning && 'animate-spin')} />
            </button>
            <button
              onClick={async () => {
                const entry = await addCustom(category)
                if (entry) navigate({ name: 'details', id: entry.id })
              }}
              className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-b from-violet-500 to-indigo-600 px-4 text-[13px] font-semibold text-white shadow-[0_10px_30px_-10px_rgba(124,92,255,0.8)] ring-1 ring-white/15 transition hover:brightness-110 active:scale-[0.97]"
            >
              <Plus className="size-4" />
              Add {category === 'game' ? 'game' : 'program'}
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="sticky top-0 z-20 -mx-8 mb-5 flex flex-wrap items-center gap-2 bg-gradient-to-b from-ink-900/95 via-ink-900/85 to-transparent px-8 pb-4 pt-2 backdrop-blur-[2px]">
          <SearchBar ref={searchRef} value={ui.query} onChange={(query) => update(category, { query })} placeholder={`Search ${copy.title.toLowerCase()}…`} />
          <FilterChips value={ui.filter} onChange={(filter) => update(category, { filter })} counts={counts} groupId={category} />
          <SortMenu value={ui.sort} onChange={(sort) => update(category, { sort })} />
          {category === 'app' && <ViewToggle value={ui.view} onChange={(v) => update(category, { view: v })} />}
        </div>

        {/* Content */}
        {loading ? (
          <SkeletonGrid category={category} />
        ) : shown.length === 0 ? (
          all.length === 0 ? (
            <EmptyState
              icon={<Gamepad2 className="size-8" />}
              title={category === 'game' ? 'No games found' : 'No apps found'}
              description={
                category === 'game'
                  ? 'Internet Blocker looks in Steam, Epic, GOG, Ubisoft, Xbox and Game Bar. Add a game by hand if yours is somewhere else.'
                  : 'Add a program by choosing its .exe file.'
              }
            >
              <button onClick={() => void addCustom(category)} className="h-10 rounded-xl px-4 text-[13px] font-semibold text-white glass hover:bg-white/10">
                Add {category === 'game' ? 'a game' : 'a program'}
              </button>
            </EmptyState>
          ) : (
            <EmptyState icon={<SearchX className="size-8" />} title="Nothing here" description={copy.empty}>
              <button
                onClick={() => update(category, { query: '', filter: 'all' })}
                className="h-10 rounded-xl px-4 text-[13px] font-semibold text-white glass hover:bg-white/10"
              >
                Clear filters
              </button>
            </EmptyState>
          )
        ) : view === 'list' ? (
          <div className="rounded-2xl p-2 glass">
            {shown.map((e, i) => (
              <motion.div key={e.id} initial={returning ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 30) * 0.012 }}>
                <AppRow entry={e} status={statusOf(e)} onOpen={() => open(e)} />
              </motion.div>
            ))}
          </div>
        ) : (
          <div
            className={cn(
              'grid gap-4',
              category === 'game' ? 'grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-5' : 'grid-cols-[repeat(auto-fill,minmax(212px,1fr))]'
            )}
          >
            {shown.map((e, i) => (
              <motion.div
                key={e.id}
                initial={returning ? false : { opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: Math.min(i, 28) * 0.018, type: 'spring', stiffness: 260, damping: 26 }}
              >
                {category === 'game' ? (
                  <GameCard entry={e} status={statusOf(e)} onOpen={() => open(e)} />
                ) : (
                  <AppCard entry={e} status={statusOf(e)} onOpen={() => open(e)} />
                )}
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function SkeletonGrid({ category }: { category: Category }): React.JSX.Element {
  return (
    <div className={cn('grid gap-4', category === 'game' ? 'grid-cols-[repeat(auto-fill,minmax(176px,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(212px,1fr))]')}>
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} className={cn('skeleton rounded-2xl', category === 'game' ? 'aspect-[2/3]' : 'h-[150px]')} />
      ))}
    </div>
  )
}
