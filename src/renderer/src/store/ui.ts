import { create } from 'zustand'
import type { Category } from '@shared/types'
import type { Filter, Sort, View } from '../components/Toolbar'

interface LibraryUi {
  query: string
  filter: Filter
  sort: Sort
  view: View
}

interface UiState {
  library: Record<Category, LibraryUi>
  update: (category: Category, patch: Partial<LibraryUi>) => void
}

const savedView = (localStorage.getItem('ib.view') as View | null) ?? 'grid'

/** Search, filter and sort per library page, kept while visiting details pages. */
export const useUi = create<UiState>((set) => ({
  library: {
    app: { query: '', filter: 'all', sort: 'name', view: savedView },
    game: { query: '', filter: 'all', sort: 'name', view: 'grid' }
  },
  update: (category, patch) => {
    if (patch.view && category === 'app') localStorage.setItem('ib.view', patch.view)
    set((s) => ({ library: { ...s.library, [category]: { ...s.library[category], ...patch } } }))
  }
}))
