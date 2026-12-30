/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** "true" only when the Android build ships a google-services.json. */
  readonly VITE_PUSH_ENABLED?: string;
  /** Optional public operator/legal details used by Legal & Privacy documents. */
  readonly VITE_PUBLIC_APP_URL?: string;
  readonly VITE_LEGAL_ENTITY_NAME?: string;
  readonly VITE_LEGAL_ENTITY_ADDRESS?: string;
  readonly VITE_LEGAL_JURISDICTION?: string;
  readonly VITE_LEGAL_CONTACT_EMAIL?: string;
  readonly VITE_LEGAL_GRIEVANCE_OFFICER?: string;
  readonly VITE_LEGAL_GRIEVANCE_EMAIL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Injected by vite.config.ts. */
declare const __APP_VERSION__: string;
declare const __BUILD_COMMIT__: string;
declare const __BUILD_NUMBER__: string;
declare const __BUILD_TIME__: string;
