/**
 * Password rules shared by the sign-up form and its strength meter.
 *
 * These mirror the Supabase project settings (minimum 8 characters plus
 * lowercase, uppercase, digit and symbol) so the meter never promises a
 * password that the server will reject.
 */

export type PasswordCheckId = 'length' | 'lower' | 'upper' | 'digit' | 'symbol';

export interface PasswordCheck {
  id: PasswordCheckId;
  /** Short label shown in the checklist under the field. */
  label: string;
  /** Phrase used when telling the user what is still missing. */
  missingText: string;
  met: boolean;
}

export type PasswordStrengthLabel = 'Weak' | 'Medium' | 'Strong';

export interface PasswordStrength {
  checks: PasswordCheck[];
  metCount: number;
  /** 0–4. Drives the four segments of the meter. */
  score: number;
  label: PasswordStrengthLabel;
  /** True only when every rule is satisfied. */
  isStrong: boolean;
  missingText: string[];
}

export function evaluatePassword(password: string): PasswordStrength {
  const checks: PasswordCheck[] = [
    {
      id: 'length',
      label: '8+ characters',
      missingText: '8 or more characters',
      met: password.length >= 8,
    },
    {
      id: 'lower',
      label: 'Lowercase',
      missingText: 'a lowercase letter',
      met: /[a-z]/.test(password),
    },
    {
      id: 'upper',
      label: 'Uppercase',
      missingText: 'an uppercase letter',
      met: /[A-Z]/.test(password),
    },
    {
      id: 'digit',
      label: 'Number',
      missingText: 'a number',
      met: /[0-9]/.test(password),
    },
    {
      id: 'symbol',
      label: 'Symbol',
      missingText: 'a symbol',
      met: /[^A-Za-z0-9]/.test(password),
    },
  ];

  const metCount = checks.filter(check => check.met).length;
  // A long password earns one extra segment once the basic rules are met.
  const bonus = password.length >= 12 ? 1 : 0;
  const score = Math.min(4, Math.max(0, metCount - 1 + bonus));
  const isStrong = metCount === checks.length;

  return {
    checks,
    metCount,
    score,
    label: score >= 4 ? 'Strong' : score >= 2 ? 'Medium' : 'Weak',
    isStrong,
    missingText: checks.filter(check => !check.met).map(check => check.missingText),
  };
}
