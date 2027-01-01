import React, { useState } from 'react';
import {
  AlertCircle, CheckCircle2, ExternalLink, FileText, Loader2, LogOut, RefreshCw, ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { LegalDocType } from '../../lib/legal/config';
import { getEffectiveDateLabel, getLegalDocument } from '../../lib/legal/documents';
import { pendingLegalUpdates } from '../../lib/legal/consent';
import { Logo } from '../brand/Logo';
import { LegalDocumentModal } from './LegalDocumentModal';

function joinDocNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/**
 * Blocking legal acceptance screen for authenticated users who have not yet
 * accepted the current Privacy Policy and Terms & Conditions (new OAuth/guest
 * onboarding, post-confirmation signup, or a version update). When a returning
 * user is missing a newer version, this screen becomes a formal "legal update"
 * popup listing only the changed document(s), their version transition, a
 * short change summary, and links to read the updated document or its public
 * page before accepting. Users cannot reach the app shell until both current
 * versions are recorded.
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

  const pending = pendingLegalUpdates(legalConsents);
  const isUpdate = legalConsents.length > 0 && pending.length > 0;
  const pendingNames = pending.map(item => getLegalDocument(item.type).shortTitle);
  const pendingNamesText = joinDocNames(pendingNames);
  const updateTitle =
    pendingNames.length === 1
      ? `Important update to our ${pendingNames[0]}`
      : `Important updates to our ${pendingNamesText}`;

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
        isUpdate
          ? `Please read and accept the updated ${pendingNamesText} to continue.`
          : 'Please read and accept both the Terms & Conditions and the Privacy Policy to continue.'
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
        <form
          onSubmit={handleAccept}
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-gate-title"
          className="w-full max-w-lg card-accent p-5 sm:p-7 space-y-5 shadow-2xl animate-fade-in"
        >
          <div className="flex items-center justify-between gap-3">
            <Logo size="sm" />
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-accent bg-brand-accent/10 border border-brand-accent/25 px-2.5 py-1 rounded-pill">
              <ShieldCheck size={12} /> {isUpdate ? 'Legal update' : 'Legal & Privacy'}
            </span>
          </div>

          <div>
            <h1
              id="legal-gate-title"
              className="font-display text-2xl sm:text-[1.75rem] font-bold text-text-primary"
            >
              {legalStatus === 'error'
                ? 'Unable to check your legal acceptance'
                : isUpdate
                  ? updateTitle
                  : 'Review and accept before continuing'}
            </h1>
            <p className="text-text-secondary text-sm leading-relaxed mt-2">
              {legalStatus === 'error'
                ? 'We could not load or verify your acceptance status. Retry when you have a connection, or sign out.'
                : isUpdate
                  ? `We've changed our ${pendingNamesText}. Check out what changed below, then accept the updated ${
                      pending.length === 1 ? 'document' : 'documents'
                    } to continue using CLIPVERSE.`
                  : 'CLIPVERSE needs your acceptance of the current Privacy Policy and Terms & Conditions before opening your workspace.'}
            </p>
          </div>

          {legalStatus !== 'error' && (
            <>
              <div className="space-y-2.5">
                {pending.map(item => {
                  const meta = getLegalDocument(item.type);
                  const publicPath = item.type === 'privacy_policy' ? '/privacy' : '/terms';
                  const versionLabel =
                    item.previousVersion && item.previousVersion !== item.currentVersion
                      ? `Version ${item.previousVersion} → ${item.currentVersion}`
                      : `Version ${item.currentVersion}`;
                  const changes =
                    meta.changeSummary.length > 0 ? meta.changeSummary : [meta.summary];

                  return (
                    <div
                      key={item.type}
                      className="rounded-2xl border border-border-default bg-bg-elevated/60 p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <FileText size={17} className="text-brand-accent shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-text-primary text-sm font-semibold">{meta.title}</p>
                            <p className="text-text-muted text-xs mt-0.5">
                              {versionLabel} · Effective {getEffectiveDateLabel(item.type)}
                            </p>
                          </div>
                        </div>
                        {isUpdate && (
                          <span className="inline-flex items-center text-[10px] font-semibold uppercase tracking-wide text-brand-accent bg-brand-accent/10 border border-brand-accent/25 px-2 py-0.5 rounded-pill shrink-0">
                            {item.isNew ? 'New' : 'Updated'}
                          </span>
                        )}
                      </div>

                      {isUpdate && (
                        <div className="rounded-xl border border-border-default/70 bg-bg-primary/40 px-3 py-2.5">
                          <p className="label-caps text-text-muted mb-1.5">What changed</p>
                          <ul className="space-y-1.5">
                            {changes.map(line => (
                              <li
                                key={line}
                                className="flex items-start gap-2 text-xs text-text-secondary leading-relaxed"
                              >
                                <span
                                  className="mt-1.5 w-1 h-1 rounded-full bg-brand-accent shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenDoc(item.type)}
                          className="btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
                        >
                          <FileText size={14} />
                          {isUpdate ? `Read updated ${meta.shortTitle}` : `Read ${meta.shortTitle}`}
                        </button>
                        <a
                          href={publicPath}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-1 py-2 text-xs font-semibold text-brand-accent hover:underline"
                        >
                          Open public page <ExternalLink size={12} />
                        </a>
                      </div>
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
                    I have read and {isUpdate ? 'accept the updated' : 'agree to the'}{' '}
                    {pending.map((item, index) => {
                      const meta = getLegalDocument(item.type);
                      return (
                        <React.Fragment key={item.type}>
                          {index > 0 ? (index === pending.length - 1 ? ' and ' : ', ') : null}
                          <button
                            type="button"
                            onClick={() => setOpenDoc(item.type)}
                            className="text-brand-accent font-semibold hover:underline"
                          >
                            {meta.shortTitle}
                          </button>
                        </React.Fragment>
                      );
                    })}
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
              {submitting
                ? 'Recording acceptance…'
                : isUpdate
                  ? 'Accept update & continue'
                  : 'Accept and continue'}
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
