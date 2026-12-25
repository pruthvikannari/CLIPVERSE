import React, { useEffect, useState } from 'react';
import { Github, LogOut, Repeat, ShieldCheck } from 'lucide-react';
import { Badge, Section } from './ui';
import { GoogleMark } from './brand/GoogleMark';
import { useAuth } from '../contexts/AuthContext';
import { providerLabel } from '../lib/authErrors';
import type { SocialProvider } from '../lib/oauth';

type Confirmation = 'switch' | 'signout' | null;

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-border-default last:border-0">
      <span className="text-text-secondary text-sm">{label}</span>
      <span className="text-text-primary text-sm text-right break-all">{children}</span>
    </div>
  );
}

function syncLabel(sync: ReturnType<typeof useAuth>['connectionSync']): string {
  switch (sync) {
    case 'saving':
      return 'Saving…';
    case 'account':
      return 'Saved to your account';
    case 'device':
      return 'Saved on this device';
    case 'unconfigured':
      return 'Not connected yet';
    default:
      return '—';
  }
}

export function AccountPanel() {
  const {
    user, profile, isGuest, authProvider, authError, clearAuthError,
    connectionSync, signOut, linkWithProvider,
  } = useAuth();
  const [confirmation, setConfirmation] = useState<Confirmation>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [linking, setLinking] = useState<SocialProvider | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  const email = isGuest ? 'Guest account' : user?.email || profile?.email || '—';
  const shownLinkError = linkError || (isGuest ? authError : null);
  const displayName =
    profile?.display_name || (isGuest ? 'Guest' : email.split('@')[0] || 'User');
  const initial = (displayName || '?').trim()[0]?.toUpperCase() ?? '?';

  useEffect(() => {
    if (!confirmation) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setConfirmation(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmation]);

  async function performSignOut() {
    setIsSigningOut(true);
    if (confirmation === 'switch') {
      localStorage.setItem('cv_switch_account', '1');
    }
    await signOut();
    setIsSigningOut(false);
    setConfirmation(null);
  }

  async function handleLink(provider: SocialProvider) {
    setLinkError(null);
    if (authError) clearAuthError();
    setLinking(provider);
    const { error } = await linkWithProvider(provider);
    if (error) {
      setLinkError(error);
      setLinking(null);
      return;
    }
    // On web the browser redirects away; on Android returning without finishing
    // the flow should leave the buttons usable again.
    setLinking(null);
  }

  const isSwitch = confirmation === 'switch';

  return (
    <Section title="Account">
      <div className="card p-4">
        <div className="flex items-center gap-3">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt=""
              className="w-12 h-12 rounded-xl object-cover border border-border-default"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-brand-accent/10 border border-brand-accent/20 flex items-center justify-center">
              <span className="text-brand-accent font-display font-bold text-lg">{initial}</span>
            </div>
          )}
          <div className="min-w-0">
            <p className="text-text-primary font-semibold truncate">{displayName}</p>
            <p className="text-text-muted text-sm truncate">{email}</p>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
              <Badge variant={profile?.role === 'admin' ? 'info' : 'default'}>
                {profile?.role === 'admin' ? 'Admin' : 'Creator'}
              </Badge>
              <Badge variant={isGuest ? 'warning' : 'success'}>
                {providerLabel(authProvider)}
              </Badge>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <DetailRow label="Sign-in method">{providerLabel(authProvider)}</DetailRow>
          <DetailRow label="Credentials">
            <span className={connectionSync === 'account' ? 'text-status-success' : undefined}>
              {syncLabel(connectionSync)}
            </span>
          </DetailRow>
        </div>

        {isGuest && (
          <div className="mt-3 p-3 rounded-xl bg-brand-accent/10 border border-brand-accent/25 space-y-3">
            <div>
              <p className="text-text-primary text-sm font-semibold">Bind this guest account</p>
              <p className="text-text-secondary text-xs leading-relaxed mt-1">
                Link Google or GitHub to keep this workspace, clips and settings on other devices.
                You stay signed in to the same account.
              </p>
            </div>

            {shownLinkError && (
              <div className="p-2.5 rounded-lg bg-status-error/10 border border-status-error/20 text-status-error text-xs leading-relaxed">
                {shownLinkError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleLink('google')}
                disabled={linking !== null || isSigningOut}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-pill border border-border-strong bg-bg-card hover:bg-bg-hover text-text-primary text-xs font-medium transition-colors disabled:opacity-60"
              >
                {linking === 'google' ? (
                  <span className="w-4 h-4 border-2 border-brand-accent/25 border-t-brand-accent rounded-full animate-spin" />
                ) : (
                  <GoogleMark size={16} />
                )}
                <span>Continue with Google</span>
              </button>
              <button
                type="button"
                onClick={() => void handleLink('github')}
                disabled={linking !== null || isSigningOut}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-pill border border-border-strong bg-bg-card hover:bg-bg-hover text-text-primary text-xs font-medium transition-colors disabled:opacity-60"
              >
                {linking === 'github' ? (
                  <span className="w-4 h-4 border-2 border-brand-accent/25 border-t-brand-accent rounded-full animate-spin" />
                ) : (
                  <Github size={16} />
                )}
                <span>Continue with GitHub</span>
              </button>
            </div>

            <p className="text-status-warning text-[11px] leading-relaxed">
              Signing out before binding permanently loses this guest workspace.
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 mt-4">
          <button
            type="button"
            onClick={() => setConfirmation('switch')}
            className="btn-secondary flex-1 py-3 text-sm"
          >
            <Repeat size={16} />
            Switch account
          </button>
          <button
            type="button"
            onClick={() => setConfirmation('signout')}
            className="btn-quiet text-status-error border-status-error/25 flex-1 py-3 text-sm"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>

        <p className="flex items-center gap-1.5 text-text-muted text-[11px] mt-3">
          <ShieldCheck size={12} className="shrink-0" />
          Workspace credentials are attached to this account, not shared with other users.
        </p>
      </div>

      {confirmation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-confirm-title"
        >
          <div className="card-elevated p-6 w-full max-w-sm">
            <h3
              id="account-confirm-title"
              className="font-display text-xl font-bold text-text-primary"
            >
              {isSwitch ? 'Switch account?' : 'Sign out?'}
            </h3>
            <p className="text-text-secondary text-sm leading-relaxed mt-2">
              {isGuest
                ? 'You are signed in as a guest. After signing out this guest account cannot be opened again, and its clips stay inaccessible. Bind Google or GitHub first to keep it.'
                : isSwitch
                  ? 'You will be signed out and returned to the sign-in screen to choose another account.'
                  : 'Your account stays intact — sign in again any time.'}
            </p>
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => setConfirmation(null)}
                className="btn-secondary flex-1 py-3 text-sm"
                disabled={isSigningOut}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={performSignOut}
                className="btn-danger flex-1 py-3 text-sm"
                disabled={isSigningOut}
              >
                {isSigningOut ? 'Signing out…' : isSwitch ? 'Switch' : 'Sign out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Section>
  );
}
