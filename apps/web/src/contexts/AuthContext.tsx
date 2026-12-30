import React, { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import type { LegalAcceptanceMethod } from '../lib/legal/config';
import {
  clearPendingLegalAcceptance,
  defaultGateMethod,
  fetchLegalConsents,
  isLegalAccepted,
  readPendingLegalAcceptance,
  recordLegalConsents,
  type LegalConsentRecord,
} from '../lib/legal/consent';
import { supabase, getSupabaseConfig, Database } from '../lib/supabase';
import { describeAuthError, readAuthRedirectError } from '../lib/authErrors';
import { profileUpgradePatch } from '../lib/profileSync';
import {
  installNativeAuthListener,
  isNativeShell,
  NATIVE_AUTH_URL,
  startIdentityLink,
  startOAuth,
  type SocialProvider,
} from '../lib/oauth';
import { saveConnectionForAccount, type ConnectionSaveResult } from '../lib/accountConnection';
import {
  getWorkspaceUrl,
  getWorkspaceUserId,
  isWorkspaceActive,
  isWorkspaceDataPlaneEnabled,
  linkWorkspace,
  restoreWorkspaceSession,
  workspaceAuthEmail,
} from '../lib/workspace';

type Profile = Database['public']['Tables']['profiles']['Row'];
type LegalStatus = 'loading' | 'accepted' | 'required' | 'error';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  isConfigured: boolean;
  /** True when the account exists but an Admin revoked access. */
  isRevoked: boolean;
  /** `google`, `github`, `email`, `anonymous` — the identity provider in use. */
  authProvider: string | null;
  /** True for an anonymous (guest) account, which cannot be recovered after sign-out. */
  isGuest: boolean;
  /** Error raised by an OAuth return trip, shown on the login screen. */
  authError: string | null;
  /** Where the workspace connection was persisted for this account. */
  connectionSync: ConnectionSaveResult | 'saving' | 'idle';
  /** True when data queries run against the user's own database. */
  workspaceConnected: boolean;
  /** URL of the active workspace project, when connected. */
  workspaceUrl: string | null;
  workspaceStatus: 'idle' | 'restoring' | 'connected';
  /** True when data queries are routed to the user's own project (beta). */
  workspaceDataPlane: boolean;
  /**
   * Owner id to write into workspace rows: the workspace `auth.users.id` when
   * the data plane is active, otherwise the central user id.
   */
  dataUserId: string | null;
  /** Re-read the local workspace client state (after linking or toggling). */
  refreshWorkspace: () => void;
  /** Immutable legal acceptance history for the signed-in account. */
  legalConsents: LegalConsentRecord[];
  /** Whether the current Privacy Policy + Terms versions are accepted. */
  legalStatus: LegalStatus;
  legalError: string | null;
  /** Record acceptance of the current versions (used by the blocking gate). */
  acceptLegal: (method?: LegalAcceptanceMethod) => Promise<{ error: string | null }>;
  refreshLegalConsents: () => Promise<void>;
  clearAuthError: () => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signInWithProvider: (provider: SocialProvider) => Promise<{ error: string | null }>;
  /** Link Google or GitHub to the signed-in guest account, keeping its data. */
  linkWithProvider: (provider: SocialProvider) => Promise<{ error: string | null }>;
  continueAsGuest: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function isAnonymousUser(user: User | null): boolean {
  if (!user) return false;
  const candidate = user as User & { is_anonymous?: boolean };
  if (typeof candidate.is_anonymous === 'boolean') return candidate.is_anonymous;
  return user.app_metadata?.provider === 'anonymous';
}

/**
 * After a guest links Google/GitHub, `app_metadata.provider` can still read
 * "anonymous" while `is_anonymous` is false. Prefer the linked identity so the
 * Account panel shows the real sign-in method.
 */
function displayProvider(user: User | null, guest: boolean): string | null {
  const raw = (user?.app_metadata?.provider as string | undefined) ?? null;
  if (!user) return null;
  if (!guest && (!raw || raw === 'anonymous')) {
    const linked = user.identities?.find(identity => identity.provider !== 'anonymous');
    if (linked) return linked.provider;
  }
  return raw;
}

function clearAuthRedirectErrorParams() {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const key of ['error', 'error_description', 'error_code']) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }
    if (url.hash.length > 1) {
      const hashParams = new URLSearchParams(url.hash.slice(1));
      let hashChanged = false;
      for (const key of ['error', 'error_description', 'error_code']) {
        if (hashParams.has(key)) {
          hashParams.delete(key);
          hashChanged = true;
        }
      }
      if (hashChanged) {
        const next = hashParams.toString();
        url.hash = next ? `#${next}` : '';
        changed = true;
      }
    }
    if (changed) window.history.replaceState(window.history.state, '', url.toString());
  } catch {
    /* URL cleanup is best-effort */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [connectionSync, setConnectionSync] = useState<ConnectionSaveResult | 'saving' | 'idle'>('idle');
  const [workspaceConnected, setWorkspaceConnected] = useState(false);
  const [workspaceUrl, setWorkspaceUrl] = useState<string | null>(null);
  const [workspaceStatus, setWorkspaceStatus] = useState<'idle' | 'restoring' | 'connected'>('idle');
  const [workspaceDataPlane, setWorkspaceDataPlane] = useState(false);
  const [legalConsents, setLegalConsents] = useState<LegalConsentRecord[]>([]);
  const [legalStatus, setLegalStatus] = useState<LegalStatus>('loading');
  const [legalError, setLegalError] = useState<string | null>(null);
  const legalRequestRef = useRef(0);

  const { isConfigured } = getSupabaseConfig();

  async function loadLegalConsents(
    userId: string,
    allowPending = true,
    accountEmail?: string | null
  ) {
    const requestId = ++legalRequestRef.current;
    setLegalError(null);
    setLegalStatus('loading');

    try {
      const fetched = await fetchLegalConsents(userId);
      if (requestId !== legalRequestRef.current) return;

      if (fetched.error) {
        setLegalConsents([]);
        setLegalError(fetched.error);
        setLegalStatus('error');
        return;
      }

      let rows = fetched.rows;
      // A pre-auth checkbox (email signup) may have just produced an immediate
      // session. Record that explicit acceptance once, only if versions match
      // the versions the user checked and the marker is still fresh.
      if (allowPending && !isLegalAccepted(rows)) {
        const pending = readPendingLegalAcceptance(accountEmail);
        if (pending) {
          const recorded = await recordLegalConsents(userId, pending.method);
          if (requestId !== legalRequestRef.current) return;
          if (!recorded.error) {
            clearPendingLegalAcceptance();
            rows = recorded.rows;
          }
        }
      }

      setLegalConsents(rows);
      setLegalStatus(isLegalAccepted(rows) ? 'accepted' : 'required');
    } catch (err) {
      if (requestId !== legalRequestRef.current) return;
      setLegalConsents([]);
      setLegalError(
        err instanceof Error ? err.message : 'Could not load your legal acceptance status.'
      );
      setLegalStatus('error');
    }
  }

  async function refreshLegalConsents() {
    if (!user) return;
    await loadLegalConsents(user.id, true, user.email);
  }

  async function acceptLegal(method?: LegalAcceptanceMethod) {
    if (!user) return { error: 'You must be signed in to accept the legal documents.' };
    const chosen = method ?? defaultGateMethod(legalConsents);
    try {
      const result = await recordLegalConsents(user.id, chosen);
      if (result.error) {
        setLegalError(result.error);
        return { error: result.error };
      }
      clearPendingLegalAcceptance();
      setLegalConsents(result.rows);
      const accepted = isLegalAccepted(result.rows);
      setLegalStatus(accepted ? 'accepted' : 'required');
      if (accepted) {
        setLegalError(null);
        return { error: null };
      }
      const message = 'Could not verify acceptance of both legal documents. Please retry.';
      setLegalError(message);
      return { error: message };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not record your acceptance. Please retry.';
      setLegalError(message);
      return { error: message };
    }
  }

  async function fetchProfile(authUser: User) {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .single();
      if (!data) return;
      const row = data as Profile;
      const patch = profileUpgradePatch(row, authUser);
      if (!patch) {
        setProfile(row);
        return;
      }
      const { data: updated } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', authUser.id)
        .select('*')
        .single();
      setProfile((updated as Profile | null) ?? { ...row, ...patch });
    } catch {
      // Missing optional table or failed settings query must not crash the app.
    }
  }

  async function refreshProfile() {
    if (user) await fetchProfile(user);
  }

  // Load the signed-in account's immutable legal acceptance history. Any user
  // without the current Privacy Policy + Terms versions is blocked by the gate
  // in App until they accept (covers OAuth, guest, email and version updates).
  useEffect(() => {
    if (!isConfigured || !user) {
      legalRequestRef.current += 1;
      setLegalConsents([]);
      setLegalError(null);
      setLegalStatus('loading');
      return;
    }
    void loadLegalConsents(user.id, true, user.email);
    return () => {
      legalRequestRef.current += 1;
    };
  }, [isConfigured, user?.id]);

  useEffect(() => {
    if (!isConfigured) {
      setIsLoading(false);
      return;
    }

    const callbackError = readAuthRedirectError(window.location.search, window.location.hash);
    if (callbackError) {
      setAuthError(callbackError);
      clearAuthRedirectErrorParams();
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user);
      setIsLoading(false);
    }).catch(() => {
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Native OAuth: the browser hands control back through `clipverse://auth-callback`.
  useEffect(() => {
    if (!isNativeShell()) return;
    let dispose: (() => void) | undefined;
    let active = true;

    installNativeAuthListener(message => {
      if (active) setAuthError(describeAuthError(message));
    })
      .then(fn => {
        if (active) dispose = fn;
        else fn();
      })
      .catch(() => {
        /* listener unavailable — the email/guest paths still work */
      });

    return () => {
      active = false;
      dispose?.();
    };
  }, []);

  // Access can be revoked at any time by an Admin, so re-check the profile
  // whenever the app comes back to the foreground instead of trusting a stale
  // cached role/status.
  useEffect(() => {
    if (!isConfigured || !user) return;

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchProfile(user!);
      }
    }

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isConfigured, user?.id]);

  // Keep the workspace connection attached to the signed-in account so a second
  // device can show which project this account belongs to.
  useEffect(() => {
    if (!isConfigured || !user) {
      setConnectionSync('idle');
      return;
    }
    let active = true;
    setConnectionSync('saving');
    saveConnectionForAccount(user.id).then(result => {
      if (active) setConnectionSync(result);
    }).catch(() => {
      // Connection sync failure must not crash the app.
    });
    return () => {
      active = false;
    };
  }, [isConfigured, user?.id]);

  function refreshWorkspace() {
    const active = isWorkspaceActive();
    const dataPlane = active && isWorkspaceDataPlaneEnabled();
    setWorkspaceConnected(active);
    setWorkspaceUrl(active ? getWorkspaceUrl() : null);
    setWorkspaceStatus(active ? 'connected' : 'idle');
    setWorkspaceDataPlane(dataPlane);
  }

  // Restore the user's own database after the central login. Nothing is
  // mandatory here: when no workspace is linked the app keeps using the
  // project compiled into the APK.
  useEffect(() => {
    if (!isConfigured || !user) {
      setWorkspaceConnected(false);
      setWorkspaceUrl(null);
      setWorkspaceStatus('idle');
      setWorkspaceDataPlane(false);
      return;
    }

    let active = true;
    const expectedEmail = workspaceAuthEmail(user.id, user.email);
    // A guest who linked a workspace before binding Google/GitHub keeps that
    // workspace account under the user-id-derived address even after OAuth adds
    // an email to the central account.
    const guestEmail = workspaceAuthEmail(user.id, null);
    const workspaceEmails =
      guestEmail === expectedEmail ? [expectedEmail] : [expectedEmail, guestEmail];
    setWorkspaceStatus('restoring');

    (async () => {
      if (await restoreWorkspaceSession(workspaceEmails)) {
        if (active) refreshWorkspace();
        return;
      }

      try {
        const { data, error } = await supabase.functions.invoke('store-user-db', {
          body: { action: 'get', includeSecrets: true },
        });
        const workspace = data?.workspace;
        if (error || !data?.configured || !workspace?.linked || !workspace?.password) {
          if (active) setWorkspaceStatus('idle');
          return;
        }

        const result = await linkWorkspace({
          url: data.targetSupabaseUrl,
          anonKey: data.anonKey,
          email: workspace.email || expectedEmail,
          password: workspace.password,
        });

        if (active) {
          if (result.ok) refreshWorkspace();
          else setWorkspaceStatus('idle');
        }
      } catch {
        if (active) setWorkspaceStatus('idle');
      }
    })();

    return () => {
      active = false;
    };
  }, [isConfigured, user?.id]);

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? describeAuthError(error.message, 'email') : null };
  }

  async function signUp(email: string, password: string, displayName?: string) {
    const redirectTo = isNativeShell() ? NATIVE_AUTH_URL : window.location.origin;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: displayName ? { display_name: displayName } : undefined,
        emailRedirectTo: redirectTo,
      },
    });

    if (error) {
      return { error: describeAuthError(error.message, 'email'), needsEmailConfirmation: false };
    }
    return { error: null, needsEmailConfirmation: !data.session };
  }

  async function signInWithProvider(provider: SocialProvider) {
    const { error } = await startOAuth(provider);
    return { error: error ? describeAuthError(error, provider) : null };
  }

  async function linkWithProvider(provider: SocialProvider) {
    const { error } = await startIdentityLink(provider);
    return { error: error ? describeAuthError(error, provider) : null };
  }

  async function continueAsGuest() {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const { error } = await supabase.auth.signInAnonymously({
      options: { data: { display_name: `Guest ${suffix}` } },
    });
    return { error: error ? describeAuthError(error.message, 'guest') : null };
  }

  async function signOut() {
    clearPendingLegalAcceptance();
    legalRequestRef.current += 1;
    setLegalConsents([]);
    setLegalError(null);
    setLegalStatus('loading');
    await supabase.auth.signOut();
    setProfile(null);
  }

  const dataUserId = workspaceDataPlane && user
    ? getWorkspaceUserId() ?? user.id
    : user?.id ?? null;
  const isRevoked = Boolean(profile && profile.is_active === false);
  const isGuest = isAnonymousUser(user);
  const authProvider = displayProvider(user, isGuest);

  return (
    <AuthContext.Provider value={{
      session, user, profile, isLoading, isConfigured, isRevoked,
      authProvider, isGuest, authError, connectionSync,
      workspaceConnected, workspaceUrl, workspaceStatus, workspaceDataPlane,
      dataUserId, refreshWorkspace,
      legalConsents, legalStatus, legalError, acceptLegal, refreshLegalConsents,
      clearAuthError: () => setAuthError(null),
      signIn, signUp, signInWithProvider, linkWithProvider, continueAsGuest, signOut, refreshProfile
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
