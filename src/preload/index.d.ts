import type { InternetBlockerApi } from '../shared/types'

declare global {
  interface Window {
    /** Present inside Electron; missing in a plain browser, where the mock API is used. */
    api?: InternetBlockerApi
  }
}

export {}
