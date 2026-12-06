import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '../lib/utils'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  tone?: 'danger' | 'safe'
  icon?: React.ReactNode
  onConfirm: () => void
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, tone = 'danger', icon, onConfirm }: ConfirmDialogProps): React.JSX.Element {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount>
              <motion.div
                className="fixed left-1/2 top-1/2 z-50 w-[420px] rounded-2xl p-6 glass-strong shadow-[0_40px_80px_-20px_rgba(0,0,0,0.8)]"
                initial={{ opacity: 0, scale: 0.94, x: '-50%', y: '-46%' }}
                animate={{ opacity: 1, scale: 1, x: '-50%', y: '-50%' }}
                exit={{ opacity: 0, scale: 0.96, x: '-50%', y: '-48%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              >
                {icon && <div className="mb-4">{icon}</div>}
                <Dialog.Title className="text-[17px] font-semibold text-white">{title}</Dialog.Title>
                <Dialog.Description className="mt-2 text-[13.5px] leading-relaxed text-white/55">{description}</Dialog.Description>
                <div className="mt-6 flex justify-end gap-2">
                  <Dialog.Close className="h-10 rounded-xl px-4 text-[13px] font-medium text-white/70 transition hover:bg-white/[0.07] hover:text-white">
                    Cancel
                  </Dialog.Close>
                  <button
                    onClick={() => {
                      onConfirm()
                      onOpenChange(false)
                    }}
                    className={cn(
                      'h-10 rounded-xl px-4 text-[13px] font-semibold text-white shadow-lg transition active:scale-[0.97]',
                      tone === 'danger'
                        ? 'bg-gradient-to-b from-rose-400 to-rose-600 shadow-rose-900/40 hover:brightness-110'
                        : 'bg-gradient-to-b from-emerald-400 to-emerald-600 shadow-emerald-900/40 hover:brightness-110'
                    )}
                  >
                    {confirmLabel}
                  </button>
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
