import { useLibrary } from '../store/library'
import { LogoMark } from './LogoMark'

/** Drag region with the app name; Windows draws its own min/max/close buttons on the right. */
export function TitleBar(): React.JSX.Element {
  const firewall = useLibrary((s) => s.snapshot?.firewall)
  const off = firewall && !(firewall.domain && firewall.private && firewall.public)
  return (
    <header className="relative z-20 flex h-11 shrink-0 items-center gap-2.5 pl-4 pr-[150px] app-drag">
      <LogoMark className="size-[22px]" />
      <span className="text-[13px] font-semibold tracking-[-0.01em] text-white/90">Internet Blocker</span>
      <div className="flex-1" />
      {firewall && (
        <span className="flex items-center gap-2 text-[11.5px] text-white/45">
          <span className={off ? 'size-1.5 rounded-full bg-amber-400' : 'size-1.5 rounded-full bg-emerald-400'} />
          {off ? 'Windows Firewall is partly off' : 'Windows Firewall active'}
        </span>
      )}
    </header>
  )
}
