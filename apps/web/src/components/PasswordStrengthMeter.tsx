import React from 'react';
import { Check } from 'lucide-react';
import clsx from 'clsx';
import { evaluatePassword } from '../lib/passwordStrength';

const TONE = {
  Weak: { text: 'text-status-error', bar: 'bg-status-error' },
  Medium: { text: 'text-status-warning', bar: 'bg-status-warning' },
  Strong: { text: 'text-status-success', bar: 'bg-status-success' },
} as const;

/**
 * Live password feedback for the sign-up form: four-bar strength gauge plus a
 * checklist of the rules the account password must satisfy. Uses the same
 * rules as the Supabase project so the meter and the server agree.
 */
export function PasswordStrengthMeter({ password }: { password: string }) {
  const strength = evaluatePassword(password);
  const tone = password ? TONE[strength.label] : null;

  return (
    <div className="mt-2.5 space-y-2">
      <div className="flex items-center gap-2.5">
        <div
          className="flex flex-1 gap-1.5"
          role="progressbar"
          aria-label="Password strength"
          aria-valuemin={0}
          aria-valuemax={4}
          aria-valuenow={strength.score}
        >
          {[0, 1, 2, 3].map(index => (
            <span
              key={index}
              className={clsx(
                'h-1.5 flex-1 rounded-full transition-colors',
                tone && index < strength.score ? tone.bar : 'bg-border-default'
              )}
            />
          ))}
        </div>
        <span
          className={clsx(
            'text-[11px] font-semibold',
            tone ? tone.text : 'text-text-muted'
          )}
          aria-live="polite"
        >
          {password ? strength.label : 'Strength'}
        </span>
      </div>

      <ul className="grid grid-cols-2 gap-x-3 gap-y-1">
        {strength.checks.map(check => (
          <li
            key={check.id}
            className={clsx(
              'flex items-center gap-1.5 text-[11px] leading-tight',
              check.met ? 'text-status-success' : 'text-text-muted'
            )}
          >
            {check.met ? (
              <Check size={12} strokeWidth={3} className="shrink-0" aria-hidden="true" />
            ) : (
              <span
                className="w-2.5 h-2.5 rounded-full border border-current opacity-60 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{check.label}</span>
            <span className="sr-only">{check.met ? ' — met' : ' — not met'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
