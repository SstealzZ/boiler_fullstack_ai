/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL prefix for backend requests (consumed by src/lib/env.ts). */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Ambient declaration for the self-hosted Inter variable font (CSS side-effect import). */
declare module '@fontsource-variable/inter'
