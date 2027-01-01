/**
 * Central configuration for CLIPVERSE legal documents, versioning and
 * operator details.
 *
 * Versions live in code so every consent record can be tied to an exact
 * immutable document version. When a document changes materially:
 *   1. bump the version/effective date below,
 *   2. update the document content in `documents.ts`,
 *   3. replace `changeSummary` with short user-facing bullets describing what
 *      changed (shown in the legal update popup returning users see),
 *   4. add a matching migration that marks the new version current in
 *      `public.legal_documents` (`supabase/migrations/`),
 *   5. existing users are automatically asked to review and re-accept the
 *      changed document(s) on next launch.
 *
 * Operator identity details are intentionally configurable through public
 * Vite env vars (see `.env.example` and `docs/LEGAL_COMPLIANCE.md`). The
 * fallbacks below contain only details that are actually known about this
 * project — never invented company names, addresses or officer names.
 */

export type LegalDocType = 'privacy_policy' | 'terms_conditions';

export type LegalAcceptanceMethod =
  | 'signup_checkbox'
  | 'onboarding_gate'
  | 'reacceptance_gate';

export interface LegalDocumentMeta {
  type: LegalDocType;
  title: string;
  shortTitle: string;
  version: string;
  effectiveDate: string;
  summary: string;
  /**
   * Short user-facing bullets describing what changed in this version. Shown
   * inside the legal update popup when a returning user has accepted an older
   * version. Replace this list whenever the document version is bumped.
   */
  changeSummary: string[];
}

export const LEGAL_DOC_TYPES: LegalDocType[] = ['privacy_policy', 'terms_conditions'];

export const LEGAL_DOCUMENTS: Record<LegalDocType, LegalDocumentMeta> = {
  privacy_policy: {
    type: 'privacy_policy',
    title: 'CLIPVERSE Privacy Policy',
    shortTitle: 'Privacy Policy',
    version: '1.0',
    effectiveDate: '2026-12-30',
    summary:
      'How CLIPVERSE collects, uses, stores, shares and deletes personal data across the web app, Android app, cloud worker and connected services.',
    changeSummary: ['Initial Privacy Policy published.'],
  },
  terms_conditions: {
    type: 'terms_conditions',
    title: 'CLIPVERSE Terms & Conditions',
    shortTitle: 'Terms & Conditions',
    version: '1.0',
    effectiveDate: '2026-12-30',
    summary:
      'The rules for using CLIPVERSE, including accounts, acceptable use, user content, AI outputs, third-party platforms, liability and governing law.',
    changeSummary: ['Initial Terms & Conditions published.'],
  },
};

function envString(key: string): string | undefined {
  const env = (import.meta as unknown as { env?: Record<string, unknown> }).env;
  const value = env?.[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export interface LegalOperatorConfig {
  productName: string;
  operatorName: string;
  operatorAddress: string;
  jurisdiction: string;
  supportEmail: string;
  grievanceOfficer: string;
  grievanceEmail: string;
  appOrigin: string;
}

const defaultSupportEmail = 'support.clipverse@gmail.com';

export const LEGAL_CONFIG: LegalOperatorConfig = {
  productName: 'CLIPVERSE',
  // Fallbacks are deliberately factual and generic. Configure the real legal
  // entity / address / officer through environment variables before relying on
  // these documents for a commercial launch.
  operatorName: envString('VITE_LEGAL_ENTITY_NAME') ?? 'CLIPVERSE (open-source project operator)',
  operatorAddress:
    envString('VITE_LEGAL_ENTITY_ADDRESS') ??
    'Not published yet — a postal address can be requested by email from the contact below.',
  jurisdiction: envString('VITE_LEGAL_JURISDICTION') ?? 'India',
  supportEmail: envString('VITE_LEGAL_CONTACT_EMAIL') ?? defaultSupportEmail,
  grievanceOfficer: envString('VITE_LEGAL_GRIEVANCE_OFFICER') ?? 'Grievance Officer, CLIPVERSE',
  grievanceEmail:
    envString('VITE_LEGAL_GRIEVANCE_EMAIL') ??
    envString('VITE_LEGAL_CONTACT_EMAIL') ??
    defaultSupportEmail,
  appOrigin:
    envString('VITE_PUBLIC_APP_URL') ??
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://project-clipverse.vercel.app'),
};

/** Format an ISO timestamp in UTC for consent history and audit display. */
export function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(date)} UTC`;
}

/** Human-friendly label for a stored consent method. */
export function consentMethodLabel(method: string): string {
  switch (method) {
    case 'signup_checkbox':
      return 'Sign-up checkbox';
    case 'onboarding_gate':
      return 'Onboarding acceptance';
    case 'reacceptance_gate':
      return 'Updated version acceptance';
    default:
      return method || 'Recorded';
  }
}
