/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** FastAPI backend, e.g. http://localhost:8000. Unset = offline mock mode. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
