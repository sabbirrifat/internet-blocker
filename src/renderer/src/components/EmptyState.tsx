import { motion } from 'motion/react'

export function EmptyState({
  icon,
  title,
  description,
  children
}: {
  icon: React.ReactNode
  title: string
  description: string
  children?: React.ReactNode
}): React.JSX.Element {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto flex max-w-sm flex-col items-center py-20 text-center"
    >
      <div className="relative mb-5 flex size-20 items-center justify-center rounded-3xl glass text-white/70">
        <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-violet-500/20 to-blue-500/10 blur-xl" />
        <div className="relative">{icon}</div>
      </div>
      <h3 className="text-[17px] font-semibold text-white">{title}</h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-white/50">{description}</p>
      {children && <div className="mt-6 flex gap-2">{children}</div>}
    </motion.div>
  )
}
