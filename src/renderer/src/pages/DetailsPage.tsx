import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  Box,
  Calendar,
  ChevronDown,
  FileCode2,
  FolderOpen,
  HardDrive,
  Info,
  Package,
  ShieldBan,
  Tag,
  Trash2,
  User
} from 'lucide-react'
import type { EntryDetails, LibraryEntry } from '@shared/types'
import { BlockToggle } from '../components/BlockToggle'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { AppIcon, Poster } from '../components/EntryArt'
import { RunningBanner } from '../components/RunningBanner'
import { SourceBadge, StatusPill } from '../components/StatusPill'
import { api } from '../lib/api'
import { cn, displayName, formatBytes, formatDate, plural, SOURCE_META } from '../lib/utils'
import { useLibrary } from '../store/library'
import { useRouter } from '../store/router'

export function DetailsPage({ id }: { id: string }): React.JSX.Element {
  const entry = useLibrary((s) => s.snapshot?.entries.find((e) => e.id === id))
  const info = useLibrary((s) => s.snapshot?.blocked[id])
  const pending = useLibrary((s) => s.pending[id])
  const revision = useLibrary((s) => s.revision)
  const system = useLibrary((s) => s.system)
  const setBlocked = useLibrary((s) => s.setBlocked)
  const restart = useLibrary((s) => s.restart)
  const removeCustom = useLibrary((s) => s.removeCustom)
  const relaunchAsAdmin = useLibrary((s) => s.relaunchAsAdmin)
  const back = useRouter((s) => s.back)

  const [details, setDetails] = useState<EntryDetails | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)

  useEffect(() => {
    let alive = true
    api.entry
      .details(id)
      .then((d) => alive && setDetails(d))
      .catch(() => alive && setDetails(null))
    return () => {
      alive = false
    }
  }, [id, revision])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [back])

  if (!entry) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-white/50">
        <p>This program is no longer in your library.</p>
        <button onClick={back} className="rounded-xl px-4 py-2 glass hover:bg-white/10">
          Go back
        </button>
      </div>
    )
  }

  const blocked = !!info
  const name = displayName(entry)
  const isGame = entry.category === 'game'
  const running = details?.running ?? []
  const togglePending = pending === 'block' || pending === 'unblock' ? pending : null

  return (
    <div className="h-full overflow-y-auto">
      {/* Hero */}
      <div className="relative h-[320px] overflow-hidden">
        {/* Masked so the artwork fades into the page instead of ending in a hard edge. */}
        <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_35%,transparent_100%)]">
          <Backdrop entry={entry} blocked={blocked} />
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/35 to-black/60" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-900/70 via-transparent to-transparent" />
        </div>
        <motion.button
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.1 }}
          onClick={back}
          className="absolute left-8 top-5 flex h-9 items-center gap-2 rounded-full bg-black/35 pl-3 pr-4 text-[13px] font-medium text-white/85 ring-1 ring-white/15 backdrop-blur-xl transition hover:bg-black/50 hover:text-white"
        >
          <ArrowLeft className="size-4" />
          Back
        </motion.button>
      </div>

      <div className="relative mx-auto -mt-[170px] max-w-[1200px] px-8 pb-14">
        {/* Identity */}
        <div className="flex items-end gap-7">
          {isGame ? (
            <div className="aspect-[2/3] w-[168px] shrink-0 overflow-hidden rounded-2xl shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/15">
              <Poster entry={entry} layoutId={`poster-${entry.id}`} dimmed={blocked} />
            </div>
          ) : (
            <div className="flex size-[132px] shrink-0 items-center justify-center rounded-[30px] glass-strong shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)]">
              <AppIcon entry={entry} size={84} layoutId={`icon-${entry.id}`} dimmed={blocked} />
            </div>
          )}
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="min-w-0 pb-2">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <SourceBadge source={entry.source} />
              <span className="rounded-full bg-black/30 px-2 py-0.5 text-[10.5px] font-medium text-white/70 ring-1 ring-white/10 backdrop-blur-md">
                {isGame ? 'Game' : 'App'}
              </span>
              <StatusPill status={pending === 'block' ? 'blocking' : pending === 'unblock' ? 'unblocking' : blocked ? 'blocked' : 'online'} />
            </div>
            <h1 className="truncate text-[38px] font-semibold leading-tight tracking-[-0.03em] text-white">{name}</h1>
            <p className="mt-1 truncate text-[14px] text-white/55">
              {[entry.publisher, entry.version && `Version ${entry.version}`].filter(Boolean).join(' · ') || SOURCE_META[entry.source].label}
            </p>
          </motion.div>
        </div>

        {/* Body */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.14, type: 'spring', stiffness: 220, damping: 26 }}
          className="mt-8 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]"
        >
          <div className="flex min-w-0 flex-col gap-5">
            <BlockToggle
              name={name}
              blocked={blocked}
              pending={togglePending}
              canChange={system?.isAdmin ?? false}
              ruleCount={info?.ruleCount ?? details?.ruleCount ?? 0}
              blockedAt={info?.blockedAt}
              onChange={(block) => void setBlocked(id, block)}
              onNeedAdmin={() => void relaunchAsAdmin()}
            />
            <AnimatePresence>
              {blocked && running.length > 0 && !togglePending && (
                <RunningBanner name={name} running={running} blocked={blocked} restarting={pending === 'restart'} onRestart={() => void restart(id)} />
              )}
            </AnimatePresence>
            <ExecutablesCard entry={entry} details={details} blocked={blocked} />
          </div>

          <div className="flex flex-col gap-5">
            <InfoCard entry={entry} details={details} />
            {entry.source === 'custom' && (
              <section className="rounded-2xl p-5 glass">
                <h3 className="text-[13px] font-semibold text-white/85">Added by you</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-white/45">
                  You added this program by hand. Removing it also removes its block.
                </p>
                <button
                  onClick={() => setConfirmRemove(true)}
                  className="mt-4 flex h-9 items-center gap-2 rounded-xl px-3 text-[12.5px] font-medium text-rose-300 ring-1 ring-rose-400/25 transition hover:bg-rose-500/10"
                >
                  <Trash2 className="size-4" /> Remove from library
                </button>
              </section>
            )}
          </div>
        </motion.div>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={`Remove ${name}?`}
        description="It disappears from your library and any block on it is lifted. You can add it again later."
        confirmLabel="Remove"
        onConfirm={async () => {
          if (await removeCustom(id)) back()
        }}
      />
    </div>
  )
}

function Backdrop({ entry, blocked }: { entry: LibraryEntry; blocked: boolean }): React.JSX.Element {
  const [heroFailed, setHeroFailed] = useState(false)
  const src = !heroFailed && entry.heroUrl ? entry.heroUrl : undefined
  const fallback = entry.coverUrl ?? entry.iconUrl
  return (
    <div className={cn('absolute inset-0 transition-[filter] duration-700', blocked && 'grayscale-[60%]')}>
      {src ? (
        <motion.img
          src={src}
          alt=""
          initial={{ scale: 1.08, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          onError={() => setHeroFailed(true)}
          className="size-full object-cover"
        />
      ) : fallback ? (
        <img src={fallback} alt="" className="size-full scale-150 object-cover opacity-70 blur-3xl saturate-[1.7]" />
      ) : null}
      <motion.div
        className="absolute inset-0"
        animate={{ backgroundColor: blocked ? 'rgba(244,63,94,0.14)' : 'rgba(0,0,0,0)' }}
        transition={{ duration: 0.7 }}
      />
    </div>
  )
}

function InfoRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <div className="mt-0.5 text-white/35">{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] uppercase tracking-[0.12em] text-white/35">{label}</div>
        <div className="mt-0.5 break-words text-[13px] text-white/85">{children}</div>
      </div>
    </div>
  )
}

function InfoCard({ entry, details }: { entry: LibraryEntry; details: EntryDetails | null }): React.JSX.Element {
  const size = formatBytes(entry.sizeBytes)
  const date = formatDate(entry.installDate)
  return (
    <section className="rounded-2xl p-5 glass">
      <h3 className="mb-1 flex items-center gap-2 text-[13px] font-semibold text-white/85">
        <Info className="size-4 text-white/40" /> Details
      </h3>
      <div className="divide-y divide-white/[0.05]">
        {entry.installLocation && (
          <InfoRow icon={<FolderOpen className="size-4" />} label="Location">
            <button
              onClick={() => void api.entry.openLocation(entry.id)}
              className="text-left text-violet-200/90 underline-offset-2 hover:text-violet-100 hover:underline"
              title="Show in File Explorer"
            >
              {entry.installLocation}
            </button>
          </InfoRow>
        )}
        {entry.publisher && (
          <InfoRow icon={<User className="size-4" />} label="Publisher">
            {entry.publisher}
          </InfoRow>
        )}
        {entry.version && (
          <InfoRow icon={<Tag className="size-4" />} label="Version">
            {entry.version}
          </InfoRow>
        )}
        {size && (
          <InfoRow icon={<HardDrive className="size-4" />} label="Size">
            {size}
          </InfoRow>
        )}
        {date && (
          <InfoRow icon={<Calendar className="size-4" />} label={entry.source === 'steam' ? 'Last updated' : 'Installed'}>
            {date}
          </InfoRow>
        )}
        <InfoRow icon={<Box className="size-4" />} label="Source">
          {SOURCE_META[entry.source].label}
        </InfoRow>
        {entry.packageFamilyName && (
          <InfoRow icon={<Package className="size-4" />} label="Store package">
            <span className="font-mono text-[11.5px] text-white/60">{entry.packageFamilyName}</span>
          </InfoRow>
        )}
        {details && details.ruleCount > 0 && (
          <InfoRow icon={<ShieldBan className="size-4" />} label="Firewall rules">
            {details.ruleCount} in the “Internet Blocker” group
          </InfoRow>
        )}
      </div>
    </section>
  )
}

function ExecutablesCard({ entry, details, blocked }: { entry: LibraryEntry; details: EntryDetails | null; blocked: boolean }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const exes = details?.executables ?? []
  const covered = exes.filter((e) => !e.protected).length
  return (
    <section className="overflow-hidden rounded-2xl glass">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-white/[0.03]">
        <div className="flex size-9 items-center justify-center rounded-xl bg-white/[0.06] text-white/60">
          <FileCode2 className="size-[18px]" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-semibold text-white/90">Covered programs</div>
          <div className="text-[12px] text-white/45">
            {details === null
              ? 'Looking for program files…'
              : entry.scope === 'exe'
                ? 'Only this program file is blocked.'
                : `${plural(covered, 'program file')} in this folder${details.packageRule ? ' plus the Store package' : ''}${details.truncated ? ' (first 300 shown)' : ''}`}
          </div>
        </div>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-white/40">
          <ChevronDown className="size-5" />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 32 }} className="overflow-hidden">
            <div className="max-h-[320px] overflow-y-auto border-t border-white/[0.06] px-3 py-2">
              {details?.packageRule && (
                <ExeRow title="Store package identity" subtitle={entry.packageFamilyName ?? ''} state={blocked ? 'blocked' : 'ready'} />
              )}
              {exes.map((e) => {
                const parts = e.path.split('\\')
                return (
                  <ExeRow
                    key={e.path}
                    title={parts.pop() ?? e.path}
                    subtitle={parts.join('\\')}
                    state={e.protected ? 'skipped' : blocked ? 'blocked' : 'ready'}
                    note={e.reason}
                  />
                )
              })}
              {exes.length === 0 && !details?.packageRule && <div className="px-2 py-3 text-[12.5px] text-white/40">No program files found.</div>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function ExeRow({ title, subtitle, state, note }: { title: string; subtitle: string; state: 'ready' | 'blocked' | 'skipped'; note?: string }): React.JSX.Element {
  return (
    <div className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-white/[0.03]">
      <span
        className={cn(
          'size-1.5 shrink-0 rounded-full',
          state === 'blocked' ? 'bg-rose-400' : state === 'skipped' ? 'bg-white/20' : 'bg-emerald-400/70'
        )}
      />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[12.5px] font-medium text-white/85">{title}</div>
        <div className="truncate font-mono text-[10.5px] text-white/35">{subtitle}</div>
      </div>
      <span
        className={cn(
          'shrink-0 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium',
          state === 'blocked' ? 'bg-rose-500/12 text-rose-300' : state === 'skipped' ? 'bg-white/5 text-white/40' : 'bg-white/5 text-white/45'
        )}
      >
        {state === 'blocked' ? 'Blocked' : state === 'skipped' ? `Skipped${note ? ` · ${note}` : ''}` : 'Will be blocked'}
      </span>
    </div>
  )
}
