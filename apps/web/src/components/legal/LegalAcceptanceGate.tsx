import React, { useState } from 'react';
import {
  AlertCircle, CheckCircle2, FileText, Loader2, LogOut, RefreshCw, ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  LEGAL_DOC_TYPES,
  type LegalDocType,
} from '../../lib/legal/config';
import { getLegalDocument } from '../../lib/legal/documents';
import { missingLegalDocs } from '../../lib/legal/consent';
import { Logo } from '../brand/Logo';
import { LegalDocumentModal } from './LegalDocumentModal';

/**
 * Blocking legal acceptance screen for authenticated users who have not yet
 * accepted the current Privacy Policy and Terms & Conditions (new OAuth/guest
 * onboarding, post-confirmation signup, or a version update). Users cannot
 * reach the app shell until both current versions are recorded.
 */
export function LegalAcceptanceGate() {
  const {
    legalConsents,
    legalStatus,
    legalError,
    acceptLegal,
    refreshLegalConsents,
    signOut,
  } = useAuth();
  const [checked, setChecked] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [openDoc, setOpenDoc] = useState<LegalDocType | null>(null);

  const needsReacceptance = legalConsents.length > 0;
  const missing = missingLegalDocs(legalConsents);
  const docsToShow = missing.length > 0 ? missing : LEGAL_DOC_TYPES;

  async function handleRetry() {
    setRetrying(true);
    setValidationError(null);
    await refreshLegalConsents();
    setRetrying(false);
  }

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    if (!checked) {
      setValidationError(
        'Please read and accept both the Terms & Conditions and the Privacy Policy to continue.'
      );
      return;
    }
    setValidationError(null);
    setSubmitting(true);
    const { error } = await acceptLegal();
    setSubmitting(false);
    if (error) setValidationError(error);
  }

  const displayError = validationError || legalError;

  return (
    <div className="h-full overflow-y-auto bg-bg-primary relative">
      <div className="pointer-events-none absolute inset-0 bg-glow-lime" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-glow-blue" aria-hidden="true" />

      <div className="relative z-10 min-h-full flex items-center justify-center p-4 sm:p-6 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
        <form onSubmit={handleAccept} className="w-full max-w-lg card-accent p-5 sm:p-7 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <Logo size="sm" />
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-accent bg-brand-accent/10 border border-brand-accent/25 px-2.5 py-1 rounded-pill">
              <ShieldCheck size={12} /> Legal &amp; Privacy
            </span>
          </div>

          <div>
            <h1 className="font-display text-2xl sm:text-[1.75rem] font-bold text-text-primary">
              {legalStatus === 'error'
                ? 'Unable to check your legal acceptance'
                : needsReacceptance
                  ? 'We updated our legal documents'
                  : 'Review and accept before continuing'}
            </h1>
            <p className="text-text-secondary text-sm leading-relaxed mt-2">
              {legalStatus === 'error'
                ? 'We could not load or verify your acceptance status. Retry when you have a connection, or sign out.'
                : needsReacceptance
                  ? 'Our Privacy Policy and/or Terms & Conditions changed. Please read the current version and accept it to keep using CLIPVERSE.'
                  : 'CLIPVERSE needs your acceptance of the current Privacy Policy and Terms & Conditions before opening your workspace.'}
            </p>
          </div>

          {legalStatus !== 'error' && (
            <>
              <div className="space-y-2.5">
                {docsToShow.map(type => {
                  const meta = getLegalDocument(type);
                  return (
                    <div
                      key={type}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border-default bg-bg-elevated/60 p-3.5"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <FileText size={17} className="text-brand-accent shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-text-primary text-sm font-semibold">{meta.title}</p>
                          <p className="text-text-muted text-xs mt-0.5">
                            Version {meta.version} · Effective {meta.effectiveDate}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOpenDoc(type)}
                        className="btn-quiet px-3 py-2 text-xs shrink-0"
                      >
                        Read
                      </button>
                    </div>
                  );
                })}
              </div>

              <div
                className={`rounded-2xl border p-3.5 ${
                  validationError
                    ? 'border-status-error/40 bg-status-error/5'
                    : 'border-border-default bg-bg-elevated/40'
                }`}
              >
                <label htmlFor="legal-gate-accept" className="flex items-start gap-3 cursor-pointer">
                  <input
                    id="legal-gate-accept"
                    type="checkbox"
                    checked={checked}
                    onChange={e => {
                      setChecked(e.target.checked);
                      if (e.target.checked) setValidationError(null);
                    }}
                    className="mt-0.5 w-4 h-4 rounded accent-[#C6F63C] shrink-0"
                    aria-invalid={Boolean(validationError)}
                    aria-describedby={validationError ? 'legal-gate-error' : undefined}
                  />
                  <span className="text-text-secondary text-xs leading-relaxed">
                    I have read and agree to the{' '}
                    <button
                      type="button"
                      onClick={() => setOpenDoc('terms_conditions')}
                      className="text-brand-accent font-semibold hover:underline"
                    >
                      Terms &amp; Conditions
                    </button>{' '}
                    and{' '}
                    <button
                      type="button"
                      onClick={() => setOpenDoc('privacy_policy')}
                      className="text-brand-accent font-semibold hover:underline"
                    >
                      Privacy Policy
                    </button>
                    .
                  </span>
                </label>
              </div>
            </>
          )}

          {displayError && (
            <div
              id="legal-gate-error"
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-status-error/10 border border-status-error/25 text-status-error text-xs leading-relaxed"
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          {legalStatus === 'error' ? (
            <button
              type="button"
              onClick={handleRetry}
              disabled={retrying}
              className="btn-primary w-full py-3.5 text-sm disabled:opacity-60"
            >
              {retrying ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
              {retrying ? 'Checking…' : 'Retry'}
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3.5 text-sm disabled:opacity-60"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              {submitting ? 'Recording acceptance…' : 'Accept and continue'}
            </button>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-[11px] text-text-muted leading-relaxed">
              We record the document versions, acceptance method and UTC timestamp with your account.
            </p>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary shrink-0"
            >
              <LogOut size={13} /> Sign out
            </button>
          </div>
        </form>
      </div>

      <LegalDocumentModal docType={openDoc} onClose={() => setOpenDoc(null)} />
    </div>
  );
}
