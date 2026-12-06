import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Toaster } from 'sonner'
import { AdminBanner } from './components/AdminBanner'
import { ScanOverlay } from './components/ScanOverlay'
import { Sidebar } from './components/Sidebar'
import { TitleBar } from './components/TitleBar'
import { BlockedPage } from './pages/BlockedPage'
import { DetailsPage } from './pages/DetailsPage'
import { LibraryPage } from './pages/LibraryPage'
import { SettingsPage } from './pages/SettingsPage'
import { useLibrary } from './store/library'
import { routeKey, useRouter, type Route } from './store/router'

function Page({ route }: { route: Route }): React.JSX.Element {
  switch (route.name) {
    case 'library':
      return <LibraryPage category={route.category} />
    case 'details':
      return <DetailsPage id={route.id} />
    case 'blocked':
      return <BlockedPage />
    case 'settings':
      return <SettingsPage />
  }
}

export default function App(): React.JSX.Element {
  const init = useLibrary((s) => s.init)
  const status = useLibrary((s) => s.status)
  const error = useLibrary((s) => s.error)
  const progress = useLibrary((s) => s.progress)
  const snapshot = useLibrary((s) => s.snapshot)
  const route = useRouter((s) => s.route)

  useEffect(() => {
    void init()
  }, [init])

  const firstScan = status === 'loading' && !snapshot && progress !== null

  return (
    <div className="grain relative flex h-full flex-col overflow-hidden">
      {/* Ambient light behind the glass */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 size-[560px] rounded-full bg-violet-600/[0.13] blur-[120px] animate-float" />
        <div className="absolute -bottom-48 right-[-10%] size-[620px] rounded-full bg-blue-600/[0.10] blur-[130px] animate-float [animation-delay:-9s]" />
      </div>

      <TitleBar />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar />
        <main className="relative m-2 ml-0 flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-900/70 shadow-[0_0_0_1px_rgba(0,0,0,0.4)]">
          <AdminBanner />
          <div className="relative min-h-0 flex-1">
            {status === 'error' ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 px-10 text-center">
                <h2 className="text-lg font-semibold text-white">Couldn't read your library</h2>
                <p className="max-w-md text-[13px] text-white/50">{error}</p>
                <button onClick={() => void init()} className="mt-2 rounded-xl px-4 py-2 text-[13px] glass hover:bg-white/10">
                  Try again
                </button>
              </div>
            ) : (
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={routeKey(route)}
                  className="absolute inset-0"
                  initial={{ opacity: 0, y: route.name === 'details' ? 16 : 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.18 } }}
                  transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                >
                  <Page route={route} />
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </main>
      </div>

      <AnimatePresence>{firstScan && <ScanOverlay progress={progress} />}</AnimatePresence>

      <Toaster
        theme="dark"
        position="bottom-right"
        offset={20}
        toastOptions={{
          classNames: {
            toast: '!bg-[#141821]/95 !backdrop-blur-xl !border !border-white/10 !rounded-2xl !shadow-2xl !text-white',
            description: '!text-white/55',
            actionButton: '!bg-violet-500 !text-white !rounded-lg !font-semibold',
            title: '!font-semibold'
          }
        }}
      />
    </div>
  )
}
