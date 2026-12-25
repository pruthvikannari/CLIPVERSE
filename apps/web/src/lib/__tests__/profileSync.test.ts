import { describe, expect, it } from 'vitest';
import { profileUpgradePatch } from '../profileSync';

describe('profileUpgradePatch', () => {
  const guestProfile = {
    email: '8d1c0a2e-1111-2222-3333-444455556666@guest.local',
    display_name: 'Guest AB12',
    avatar_url: null,
  };

  it('fills in the provider email, name and avatar for a linked guest', () => {
    const patch = profileUpgradePatch(guestProfile, {
      email: 'Creator@Example.com',
      user_metadata: {
        display_name: 'Guest AB12',
        full_name: 'Creator Person',
        avatar_url: 'https://example.com/avatar.png',
      },
    });

    expect(patch).toEqual({
      email: 'creator@example.com',
      display_name: 'Creator Person',
      avatar_url: 'https://example.com/avatar.png',
    });
  });

  it('keeps a display name the guest customised', () => {
    const patch = profileUpgradePatch(
      { ...guestProfile, display_name: 'Real Name' },
      { email: 'creator@example.com', user_metadata: { name: 'Provider Name' } }
    );
    expect(patch).toEqual({ email: 'creator@example.com' });
  });

  it('falls back to the email prefix when no provider name exists', () => {
    const patch = profileUpgradePatch(guestProfile, {
      email: 'creator@example.com',
      user_metadata: {},
    });
    expect(patch?.display_name).toBe('creator');
  });

  it('does nothing for profiles that already have a real account', () => {
    expect(
      profileUpgradePatch(
        { email: 'creator@example.com', display_name: 'Creator', avatar_url: null },
        { email: 'other@example.com' }
      )
    ).toBeNull();
    expect(profileUpgradePatch(guestProfile, { email: null })).toBeNull();
  });
});
