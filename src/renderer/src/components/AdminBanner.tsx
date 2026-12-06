import { AnimatePresence, motion } from 'motion/react'
import { ShieldAlert } from 'lucide-react'
import { useLibrary } from '../store/library'

export function AdminBanner(): React.JSX.Element {
  const system = useLibrary((s) => s.system)
  const relaunch = useLibrary((s) => s.relaunchAsAdmin)
  const show = system !== null && !system.isAdmin
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="shrink-0 overflow-hidden">
          <div className="mx-6 mt-1 flex items-center gap-3 rounded-xl border border-amber-300/15 bg-[linear-gradient(100deg,rgba(251,191,36,0.13),rgba(124,92,255,0.08))] px-4 py-2.5">
            <ShieldAlert className="size-4 shrink-0 text-amber-300" />
            <p className="flex-1 text-[12.5px] text-amber-50/80">
              <span className="font-semibold text-amber-100">Limited mode.</span> You can browse, but blocking needs administrator rights.
            </p>
            <button
              onClick={() => void relaunch()}
              className="h-8 shrink-0 rounded-lg bg-amber-300 px-3 text-[12px] font-semibold text-amber-950 transition hover:bg-amber-200 active:scale-[0.97]"
            >
              Restart as administrator
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
