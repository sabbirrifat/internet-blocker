import type { InternetBlockerApi } from '@shared/types'
import { createMockApi } from './mockApi'

/** The real bridge inside Electron; a fake one when the UI runs in a plain browser. */
export const api: InternetBlockerApi = window.api ?? createMockApi()

export const isMock = !window.api
