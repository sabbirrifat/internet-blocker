import { ExternalLink, Flame, Info, Library, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react'
import { LogoMark } from '../components/LogoMark'
import { Switch } from '../components/Switch'
import { api } from '../lib/api'
import { cn, formatRelative } from '../lib/utils'
import { useLibrary } from '../store/library'

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="rounded-2xl p-6 glass">
      <h2 className="mb-4 flex items-center gap-2.5 text-[14px] font-semibold text-white/90">
        <span className="flex size-8 items-center justify-center rounded-lg bg-white/[0.06] text-white/60">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

export function SettingsPage(): React.JSX.Element {
  const system = useLibrary((s) => s.system)
  const snapshot = useLibrary((s) => s.snapshot)
  const settings = useLibrary((s) => s.settings)
  const scanning = useLibrary((s) => s.scanning)
  const rescan = useLibrary((s) => s.rescan)
  const setSettings = useLibrary((s) => s.setSettings)
  const relaunch = useLibrary((s) => s.relaunchAsAdmin)
  const fw = snapshot?.firewall
  const hidden = snapshot?.entries.filter((e) => e.isSystem).length ?? 0

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[860px] px-8 pb-12">
        <div className="pb-6 pt-5">
          <h1 className="text-[30px] font-semibold tracking-[-0.025em] text-gradient">Settings</h1>
          <p className="mt-1 text-[13px] text-white/45">How Internet Blocker works on this PC.</p>
        </div>

        <div className="flex flex-col gap-4">
          <Card icon={system?.isAdmin ? <ShieldCheck className="size-4 text-emerald-300" /> : <ShieldAlert className="size-4 text-amber-300" />} title="Permissions">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[13.5px] text-white/85">{system?.isAdmin ? 'Running as administrator' : 'Running without administrator rights'}</div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-white/45">
                  {system?.isAdmin
                    ? 'Internet Blocker can add and remove Windows Firewall rules.'
                    : 'You can browse your library, but blocking and unblocking need administrator rights.'}
                </p>
              </div>
              {!system?.isAdmin && (
                <button onClick={() => void relaunch()} className="h-9 shrink-0 rounded-xl bg-amber-300 px-3.5 text-[12.5px] font-semibold text-amber-950 hover:bg-amber-200">
                  Restart as administrator
                </button>
              )}
            </div>
          </Card>

          <Card icon={<Flame className="size-4" />} title="Windows Firewall">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['domain', 'Domain'],
                  ['private', 'Private'],
                  ['public', 'Public']
                ] as const
              ).map(([key, label]) => {
                const on = fw?.[key]
                return (
                  <div key={key} className="rounded-xl bg-black/20 px-4 py-3 ring-1 ring-white/[0.06]">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-white/35">{label} network</div>
                    <div className={cn('mt-1 flex items-center gap-2 text-[13.5px] font-medium', on === undefined ? 'text-white/40' : on ? 'text-emerald-300' : 'text-amber-300')}>
                      <span className={cn('size-1.5 rounded-full', on === undefined ? 'bg-white/30' : on ? 'bg-emerald-400' : 'bg-amber-400')} />
                      {on === undefined ? 'Unknown' : on ? 'On' : 'Off'}
                    </div>
                  </div>
                )
              })}
            </div>
            {fw && !(fw.domain && fw.private && fw.public) && (
              <p className="mt-3 text-[12.5px] text-amber-200/70">Blocks only work while Windows Firewall is on for the network you are connected to.</p>
            )}
            <div className="mt-4 flex items-center justify-between gap-4">
              <p className="text-[12.5px] leading-relaxed text-white/45">Rules are kept in the “Internet Blocker” group and stay in place after a restart.</p>
              <button
                onClick={() => void api.system.openFirewall()}
                className="flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[12.5px] font-medium text-white/80 ring-1 ring-white/10 transition hover:bg-white/[0.07] hover:text-white"
              >
                <ExternalLink className="size-3.5" /> Open Windows Firewall
              </button>
            </div>
          </Card>

          <Card icon={<Library className="size-4" />} title="Library">
            <div className="flex items-center justify-between gap-4 py-1">
              <div>
                <div className="text-[13.5px] text-white/85">Show runtimes & drivers</div>
                <p className="mt-1 text-[12.5px] text-white/45">
                  {hidden} items like Visual C++ redistributables and graphics drivers are hidden.
                </p>
              </div>
              <Switch label="Show runtimes and drivers" checked={settings.showSystem} onChange={(v) => void setSettings({ showSystem: v })} />
            </div>
            <div className="my-4 h-px bg-white/[0.06]" />
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-[13.5px] text-white/85">Rescan this PC</div>
                <p className="mt-1 text-[12.5px] text-white/45">Last scanned {formatRelative(snapshot?.scannedAt)}.</p>
              </div>
              <button
                onClick={() => void rescan()}
                disabled={scanning}
                className="flex h-9 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[12.5px] font-medium text-white/80 ring-1 ring-white/10 transition hover:bg-white/[0.07] hover:text-white disabled:cursor-wait"
              >
                <RefreshCw className={cn('size-3.5', scanning && 'animate-spin')} />
                {scanning ? 'Scanning…' : 'Rescan now'}
              </button>
            </div>
          </Card>

          <Card icon={<Info className="size-4" />} title="About">
            <div className="flex items-center gap-4">
              <LogoMark className="size-12" />
              <div>
                <div className="text-[14px] font-semibold text-white">Internet Blocker</div>
                <div className="text-[12.5px] text-white/45">Version {system?.appVersion ?? '1.0.0'}</div>
              </div>
            </div>
            <p className="mt-4 text-[12.5px] leading-relaxed text-white/45">
              Blocking adds an outbound and an inbound Windows Firewall rule for every program file in the app's folder (and its Store package,
              if it has one). The blocked program sees failed connections, as if the PC were offline. Connections it opened before the block
              stay open until it restarts.
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
