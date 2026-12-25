/**
 * CLIPVERSE workspace data plane.
 *
 * Central project  → authentication + the encrypted credential vault.
 * Workspace project → the user's own Supabase project, created from
 *                     `supabase/templates/user_workspace_template.sql`.
 *
 * The template is written against `auth.uid()` Row Level Security, so the app
 * needs a real session *inside* the user's project. On first link CLIPVERSE
 * creates an account there (central email + a generated password) and keeps the
 * password encrypted in the central vault; every later sign-in fetches it and
 * signs in silently. Until a workspace is linked, `db()` falls back to the
 * central client, which keeps single-project deployments working unchanged.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const WORKSPACE_URL_KEY = 'cv_workspace_url';
const WORKSPACE_ANON_KEY = 'cv_workspace_anon_key';
const WORKSPACE_SESSION_KEY = 'cv-workspace-auth';

export type WorkspaceLinkCode =
  | 'linked'
  | 'created'
  | 'email_confirmation_required'
  | 'invalid_credentials'
  | 'invalid_url'
  | 'missing_credentials'
  | 'failed';

export interface WorkspaceLinkInput {
  url: string;
  anonKey: string;
  email: string;
  password: string;
}

export interface WorkspaceLinkResult {
  ok: boolean;
  code: WorkspaceLinkCode;
  message: string;
  userId?: string;
}

let activeClient: SupabaseClient | null = null;
let activeUrl: string | null = null;
let activeUserId: string | null = null;

const DATA_PLANE_FLAG = 'cv_workspace_data_plane';

function readStorage(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (typeof window === 'undefined') return;
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private-mode storage failures must not break community login.
  }
}

/** `https://<ref>.supabase.co`, without a trailing slash. */
export function normalizeWorkspaceUrl(raw: string): string | null {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.pathname !== '/' && parsed.pathname !== '') return null;
    if (!parsed.hostname.includes('.')) return null;
    return `${parsed.origin}`;
  } catch {
    return null;
  }
}

/**
 * Workspace accounts use the central email when one exists (Google, GitHub,
 * email/password). Guests have no email, so a deterministic address scoped to
 * the account is used instead — it never receives mail and cannot be guessed
 * from another account.
 */
export function workspaceAuthEmail(centralUserId: string, centralEmail?: string | null): string {
  const email = (centralEmail || '').trim().toLowerCase();
  if (email.includes('@')) return email;
  return `${centralUserId.replace(/[^a-zA-Z0-9-]/g, '')}@workspace.clipverse.local`;
}

/** 32 characters, URL-safe, generated on device and stored encrypted server-side. */
export function generateWorkspacePassword(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(32);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
}

export function createWorkspaceClient(url: string, anonKey: string): SupabaseClient {
  return createClient(url, anonKey, {
    auth: {
      storageKey: WORKSPACE_SESSION_KEY,
      persistSession: true,
      autoRefreshToken: true,
      // The workspace is never an OAuth redirect target; central auth owns that.
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  });
}

function activate(client: SupabaseClient, url: string, userId: string | null) {
  activeClient = client;
  activeUrl = url;
  activeUserId = userId;
  writeStorage(WORKSPACE_URL_KEY, url);
}

export function getWorkspaceClient(): SupabaseClient | null {
  return activeClient;
}

export function getWorkspaceUrl(): string | null {
  return activeUrl;
}

/** `auth.users.id` inside the workspace project, once linked. */
export function getWorkspaceUserId(): string | null {
  return activeUserId;
}

export function isWorkspaceActive(): boolean {
  return activeClient !== null;
}

/**
 * Route app data reads/writes to the workspace project.
 *
 * Off by default: the cloud worker still polls the central project for jobs, so
 * switching the app to another database without worker support would strand new
 * jobs. The Connections screen exposes it as an explicit beta toggle.
 */
export function isWorkspaceDataPlaneEnabled(): boolean {
  return readStorage(DATA_PLANE_FLAG) === 'true';
}

export function setWorkspaceDataPlaneEnabled(enabled: boolean) {
  writeStorage(DATA_PLANE_FLAG, enabled ? 'true' : 'false');
}

/** Cached workspace target, so the session can be restored before the vault call returns. */
export function getCachedWorkspaceTarget(): { url: string; anonKey: string } | null {
  const url = readStorage(WORKSPACE_URL_KEY);
  const anonKey = readStorage(WORKSPACE_ANON_KEY);
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

function cacheWorkspaceTarget(url: string, anonKey: string) {
  writeStorage(WORKSPACE_URL_KEY, url);
  writeStorage(WORKSPACE_ANON_KEY, anonKey);
}

export async function unlinkWorkspace(): Promise<void> {
  try {
    await activeClient?.auth.signOut();
  } catch {
    // Ignore sign-out failures — local state is cleared regardless.
  }
  activeClient = null;
  activeUrl = null;
  activeUserId = null;
  writeStorage(WORKSPACE_URL_KEY, null);
  writeStorage(WORKSPACE_ANON_KEY, null);
  // Workspace sessions are stored under their own key by supabase-js.
  try {
    if (typeof window !== 'undefined') {
      Object.keys(window.localStorage)
        .filter(key => key.startsWith(WORKSPACE_SESSION_KEY))
        .forEach(key => window.localStorage.removeItem(key));
    }
  } catch {
    // Ignore.
  }
}

function requiresEmailConfirmation(message: string): boolean {
  const text = message.toLowerCase();
  return text.includes('confirm') || text.includes('not confirmed');
}

/**
 * Sign into (or create) the workspace account and make the workspace the active
 * data plane. Safe to call repeatedly: an existing session short-circuits.
 */
export async function linkWorkspace(input: WorkspaceLinkInput): Promise<WorkspaceLinkResult> {
  const url = normalizeWorkspaceUrl(input.url);
  const anonKey = (input.anonKey || '').trim();
  const email = (input.email || '').trim().toLowerCase();
  const password = input.password || '';

  if (!url) {
    return { ok: false, code: 'invalid_url', message: 'Enter a valid https://<project>.supabase.co URL.' };
  }
  if (!anonKey || !email || password.length < 8) {
    return {
      ok: false,
      code: 'missing_credentials',
      message: 'A workspace email, its anon key and a password of at least 8 characters are required.',
    };
  }

  const client = createWorkspaceClient(url, anonKey);

  try {
    const existing = await client.auth.getSession();
    if (existing.data.session?.user) {
      activate(client, url, existing.data.session.user.id);
      cacheWorkspaceTarget(url, anonKey);
      return {
        ok: true,
        code: 'linked',
        userId: existing.data.session.user.id,
        message: 'Already signed in to your workspace database.',
      };
    }

    const signIn = await client.auth.signInWithPassword({ email, password });
    if (!signIn.error && signIn.data.session?.user) {
      activate(client, url, signIn.data.session.user.id);
      cacheWorkspaceTarget(url, anonKey);
      return {
        ok: true,
        code: 'linked',
        userId: signIn.data.session.user.id,
        message: 'Signed in to your workspace database.',
      };
    }

    if (signIn.error && requiresEmailConfirmation(signIn.error.message)) {
      return {
        ok: false,
        code: 'email_confirmation_required',
        message:
          'Your workspace project still requires email confirmation. Open your Supabase project → Authentication → Providers → Email → turn off "Confirm email", then link again.',
      };
    }

    const signUp = await client.auth.signUp({
      email,
      password,
      options: { data: { display_name: 'CLIPVERSE' } },
    });

    if (!signUp.error && signUp.data.session?.user) {
      activate(client, url, signUp.data.session.user.id);
      cacheWorkspaceTarget(url, anonKey);
      return {
        ok: true,
        code: 'created',
        userId: signUp.data.session.user.id,
        message: 'Created your workspace account and connected the app.',
      };
    }

    if (!signUp.error && signUp.data.user && !signUp.data.session) {
      return {
        ok: false,
        code: 'email_confirmation_required',
        message:
          'Your workspace project requires email confirmation. Confirm the email it just sent, or turn off "Confirm email" in Authentication → Providers → Email, then link again.',
      };
    }

    const message = signUp.error?.message || signIn.error?.message || 'Could not sign in to your workspace database.';
    if (message.toLowerCase().includes('already registered')) {
      return {
        ok: false,
        code: 'invalid_credentials',
        message: 'This workspace account already exists with a different password. Use "Sign in with a different workspace account" below.',
      };
    }
    if (message.toLowerCase().includes('invalid')) {
      return {
        ok: false,
        code: 'invalid_credentials',
        message: 'The workspace email or password does not match an account in that project.',
      };
    }
    return { ok: false, code: 'failed', message };
  } catch (error) {
    return {
      ok: false,
      code: 'failed',
      message: error instanceof Error ? error.message : 'Could not reach your workspace database.',
    };
  }
}

/**
 * Restore a previously linked workspace without user interaction: cached target
 * first (fast path, session still valid), then the encrypted vault credentials.
 *
 * `expectedEmail` guards against reusing a session that belongs to a different
 * central account on the same device.
 */
export async function restoreWorkspaceSession(
  expectedEmail?: string | string[]
): Promise<boolean> {
  const cached = getCachedWorkspaceTarget();
  if (!cached) return false;
  const client = createWorkspaceClient(cached.url, cached.anonKey);
  try {
    const { data } = await client.auth.getSession();
    if (!data.session?.user) return false;
    const expected = (Array.isArray(expectedEmail) ? expectedEmail : expectedEmail ? [expectedEmail] : [])
      .map(value => value.trim().toLowerCase())
      .filter(Boolean);
    if (expected.length) {
      const sessionEmail = (data.session.user.email || '').trim().toLowerCase();
      if (!expected.includes(sessionEmail)) {
        await client.auth.signOut();
        return false;
      }
    }
    activate(client, cached.url, data.session.user.id);
    return true;
  } catch {
    return false;
  }
}
