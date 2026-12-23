/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_JOTFORM_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
