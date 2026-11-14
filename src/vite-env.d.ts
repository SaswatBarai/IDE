/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Node/Express API (Phase 2). */
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
