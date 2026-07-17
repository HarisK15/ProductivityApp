/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL. When both this and the anon key are set, Lumen uses the real backend. */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase anon/public API key. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
