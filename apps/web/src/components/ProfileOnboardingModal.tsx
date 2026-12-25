import React, { useState } from 'react';
import { Sparkles, Check, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { Logo } from './brand/Logo';

const GENDERS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'] as const;

export function ProfileOnboardingModal() {
  const { user, profile, isGuest, refreshProfile } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  if (!user || dismissed) return null;

  // Check if the user has already completed onboarding (either in profile or auth metadata)
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const hasMetaName = Boolean(meta.first_name && meta.last_name);
  const isGenericGuest = !profile?.display_name || /^guest\b/i.test(profile.display_name.trim());
  const needsOnboarding =
    !hasMetaName &&
    (isGuest
      ? isGenericGuest
      : !profile?.display_name || profile.display_name === user.email?.split('@')[0]);

  if (!needsOnboarding) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) {
      setError('Please enter both your first name and last name.');
      return;
    }
    const parsedAge = Number(age);
    if (!Number.isInteger(parsedAge) || parsedAge <= 12 || parsedAge > 120) {
      setError('Please enter a valid age greater than 12 years.');
      return;
    }
    if (!gender) {
      setError('Please select your gender.');
      return;
    }

    setSaving(true);
    setError(null);
    const fullName = `${firstName.trim()} ${lastName.trim()}`;

    try {
      await supabase.auth.updateUser({
        data: {
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          age: parsedAge,
          gender,
          full_name: fullName,
        },
      });

      await supabase
        .from('profiles')
        .update({
          display_name: fullName,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          age: parsedAge,
          gender,
        })
        .eq('id', user!.id);

      await refreshProfile();
      setDismissed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Complete your profile"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md card-accent p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <Logo size="sm" />
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-accent bg-brand-accent/10 border border-brand-accent/25 px-2.5 py-1 rounded-pill">
            <Sparkles size={12} /> Welcome
          </span>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-text-primary">Tell us about you</h2>
          <p className="text-text-secondary text-sm mt-1">
            Personalize your CLIPVERSE workspace before you get started.
          </p>
        </div>

        {error && (
          <p className="text-xs text-status-error bg-status-error/10 border border-status-error/25 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label-caps block mb-1.5">First Name *</label>
            <input
              type="text"
              required
              value={firstName}
              onChange={e => setFirstName(e.target.value)}
              placeholder="First name"
              className="input-field py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="label-caps block mb-1.5">Last Name *</label>
            <input
              type="text"
              required
              value={lastName}
              onChange={e => setLastName(e.target.value)}
              placeholder="Last name"
              className="input-field py-2.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="label-caps block mb-1.5">Age (13+) *</label>
          <input
            type="number"
            required
            min={13}
            max={120}
            value={age}
            onChange={e => setAge(e.target.value)}
            placeholder="Must be greater than 12"
            className="input-field py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="label-caps block mb-2">Gender *</label>
          <div className="grid grid-cols-2 gap-2">
            {GENDERS.map(option => (
              <button
                key={option}
                type="button"
                onClick={() => setGender(option)}
                className={`py-2.5 px-3 rounded-xl text-xs font-medium border transition-all ${
                  gender === option
                    ? 'bg-brand-accent/15 border-brand-accent text-brand-accent shadow-[0_0_16px_-4px_rgba(198,246,60,0.4)]'
                    : 'bg-bg-elevated border-border-default text-text-secondary hover:text-text-primary'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-primary w-full py-3 text-sm"
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          {saving ? 'Saving…' : 'Continue to CLIPVERSE'}
        </button>
      </form>
    </div>
  );
}
