import { create } from 'zustand'
import type { Category } from '@shared/types'

export type Route =
  | { name: 'library'; category: Category }
  | { name: 'details'; id: string }
  | { name: 'blocked' }
  | { name: 'settings' }

interface RouterState {
  route: Route
  history: Route[]
  /** Scroll offsets of the library pages, restored when coming back from a details page. */
  scroll: Record<string, number>
  navigate: (route: Route) => void
  /** Top-level navigation from the sidebar: clears the back stack. */
  go: (route: Route) => void
  back: () => void
  saveScroll: (key: string, top: number) => void
}

export const useRouter = create<RouterState>((set, get) => ({
  route: { name: 'library', category: 'app' },
  history: [],
  scroll: {},
  navigate: (route) => set((s) => ({ route, history: [...s.history, s.route] })),
  go: (route) => set({ route, history: [] }),
  back: () => {
    const { history } = get()
    if (history.length === 0) return set({ route: { name: 'library', category: 'app' } })
    set({ route: history[history.length - 1], history: history.slice(0, -1) })
  },
  saveScroll: (key, top) => set((s) => ({ scroll: { ...s.scroll, [key]: top } }))
}))

export function routeKey(route: Route): string {
  switch (route.name) {
    case 'library':
      return `library:${route.category}`
    case 'details':
      return `details:${route.id}`
    default:
      return route.name
  }
}
