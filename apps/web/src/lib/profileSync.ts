/**
 * Keeps a profile in step when a guest account is upgraded to Google/GitHub.
 *
 * `handle_new_user()` only runs on INSERT, so an anonymous user's profile keeps
 * its generated `@guest.local` email and "Guest XXXX" name after linking an
 * OAuth identity. Fill in the real values once, while leaving any name the
 * guest customised through onboarding untouched.
 */
export interface SyncableProfile {
  email?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
}

export interface SyncableAuthUser {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}

export interface ProfileUpgradePatch {
  email?: string;
  display_name?: string;
  avatar_url?: string;
}

function pickString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

export function isGuestPlaceholderName(name?: string | null): boolean {
  return !name || /^guest\b/i.test(name.trim());
}

export function profileUpgradePatch(
  profile: SyncableProfile,
  user: SyncableAuthUser
): ProfileUpgradePatch | null {
  const email = (user.email || '').trim().toLowerCase();
  if (!email || !profile.email || !profile.email.toLowerCase().endsWith('@guest.local')) {
    return null;
  }

  const patch: ProfileUpgradePatch = { email };
  const meta = user.user_metadata ?? {};
  const name = pickString(meta.full_name, meta.name, meta.user_name, meta.preferred_username);
  if (isGuestPlaceholderName(profile.display_name)) {
    patch.display_name = name || email.split('@')[0];
  }

  const avatar = pickString(meta.avatar_url, meta.picture);
  if (!profile.avatar_url && avatar) patch.avatar_url = avatar;

  return patch;
}
