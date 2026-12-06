import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, Gamepad2, LayoutGrid, Loader2, ShieldCheck, ShieldOff, Unplug } from 'lucide-react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { AppIcon } from '../components/EntryArt'
import { cn, displayName, formatRelative, plural } from '../lib/utils'
import { useLibrary } from '../store/library'
import { useRouter } from '../store/router'

export function BlockedPage(): React.JSX.Element {
  const snapshot = useLibrary((s) => s.snapshot)
  const pending = useLibrary((s) => s.pending)
  const setBlocked = useLibrary((s) => s.setBlocked)
  const unblockAll = useLibrary((s) => s.unblockAll)
  const removeOrphan = useLibrary((s) => s.removeOrphan)
  const navigate = useRouter((s) => s.navigate)
  const go = useRouter((s) => s.go)
  const [confirm, setConfirm] = useState(false)
  const [busyAll, setBusyAll] = useState(false)

  const rows = useMemo(() => {
    if (!snapshot) return []
    return snapshot.entries
      .filter((e) => snapshot.blocked[e.id])
      .map((e) => ({ entry: e, info: snapshot.blocked[e.id] }))
      .sort((a, b) => b.info.blockedAt.localeCompare(a.info.blockedAt))
  }, [snapshot])
  const orphans = snapshot?.orphans ?? []
  const total = rows.length + orphans.length

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1100px] px-8 pb-12">
        <div className="flex items-end justify-between gap-4 pb-6 pt-5">
          <div>
            <h1 className="text-[30px] font-semibold tracking-[-0.025em] text-gradient">Blocked</h1>
            <p className="mt-1 text-[13px] text-white/45">
              {rows.length === 0 ? 'Every program can reach the internet.' : `${plural(rows.length, 'program')} can't reach the internet.`}
            </p>
          </div>
          {total > 0 && (
            <button
              onClick={() => setConfirm(true)}
              disabled={busyAll}
              className="flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-semibold text-emerald-200 ring-1 ring-emerald-400/30 transition hover:bg-emerald-500/10 disabled:cursor-wait"
            >
              {busyAll ? <Loader2 className="size-4 animate-spin" /> : <Unplug className="size-4" />}
              Unblock all
            </button>
          )}
        </div>

        {rows.length === 0 && orphans.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="size-9 text-emerald-300" />}
            title="Nothing is blocked"
            description="Open any app or game and switch it to Offline to cut it off from the internet."
          >
            <button onClick={() => go({ name: 'library', category: 'app' })} className="flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-semibold text-white glass hover:bg-white/10">
              <LayoutGrid className="size-4" /> Browse apps
            </button>
            <button onClick={() => go({ name: 'library', category: 'game' })} className="flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-semibold text-white glass hover:bg-white/10">
              <Gamepad2 className="size-4" /> Browse games
            </button>
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-2.5">
            <AnimatePresence initial={false}>
              {rows.map(({ entry, info }, i) => {
                const busy = pending[entry.id] === 'unblock'
                return (
                  <motion.div
                    key={entry.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.03 } }}
                    exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
                    className="group flex items-center gap-4 rounded-2xl border-rose-400/15 p-3 pr-4 glass"
                  >
                    <button onClick={() => navigate({ name: 'details', id: entry.id })} className="flex min-w-0 flex-1 items-center gap-4 text-left">
                      <div className="relative">
                        <AppIcon entry={entry} size={44} glow={false} dimmed layoutId={`icon-${entry.id}`} />
                        <span className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full bg-rose-500 ring-2 ring-ink-900">
                          <ShieldOff className="size-3 text-white" />
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-semibold text-white/90">{displayName(entry)}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-[12px] text-white/40">
                          <span>{entry.category === 'game' ? 'Game' : 'App'}</span>
                          <span>·</span>
                          <span>Blocked {formatRelative(info.blockedAt)}</span>
                          <span>·</span>
                          <span>{plural(info.ruleCount, 'rule')}</span>
                        </div>
                      </div>
                      <ChevronRight className="size-4 text-white/20 transition group-hover:text-white/50" />
                    </button>
                    <button
                      onClick={() => void setBlocked(entry.id, false)}
                      disabled={busy}
                      className={cn(
                        'flex h-9 w-[118px] items-center justify-center gap-2 rounded-xl bg-emerald-500/15 text-[12.5px] font-semibold text-emerald-200 ring-1 ring-emerald-400/25 transition hover:bg-emerald-500/25',
                        busy && 'cursor-wait'
                      )}
                    >
                      {busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                      {busy ? 'Restoring' : 'Unblock'}
                    </button>
                  </motion.div>
                )
              })}
            </AnimatePresence>

            {orphans.length > 0 && (
              <div className="mt-8">
                <h2 className="mb-1 text-[13px] font-semibold text-white/80">Rules for programs that are no longer installed</h2>
                <p className="mb-3 text-[12.5px] text-white/40">These firewall rules belong to programs Internet Blocker can't find any more.</p>
                {orphans.map((o) => (
                  <div key={o.entryId} className="mb-2 flex items-center gap-4 rounded-2xl p-3 pr-4 glass">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-white/5 text-white/40">
                      <Unplug className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-medium text-white/80">{o.name}</div>
                      <div className="truncate text-[11.5px] text-white/35">
                        {plural(o.ruleCount, 'rule')}
                        {o.programs[0] ? ` · ${o.programs[0]}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => void removeOrphan(o.entryId)}
                      className="h-9 rounded-xl px-3 text-[12.5px] font-medium text-white/70 ring-1 ring-white/10 transition hover:bg-white/[0.07] hover:text-white"
                    >
                      Remove rules
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        tone="safe"
        icon={
          <div className="flex size-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/25">
            <ShieldCheck className="size-6" />
          </div>
        }
        title="Unblock everything?"
        description={`All ${plural(total, 'program')} get internet access back, and every rule in the “Internet Blocker” firewall group is removed.`}
        confirmLabel="Unblock all"
        onConfirm={async () => {
          setBusyAll(true)
          await unblockAll()
          setBusyAll(false)
        }}
      />
    </div>
  )
}
