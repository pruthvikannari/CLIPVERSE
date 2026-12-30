import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { Section, Toggle } from '../ui';
import { useAuth } from '../../contexts/AuthContext';
import { useUpdates } from '../../contexts/UpdateContext';
import { supabase } from '../../lib/supabase';
import {
  LEGAL_CONFIG,
  LEGAL_DOCUMENTS,
  consentMethodLabel,
  formatUtcTimestamp,
  type LegalDocType,
} from '../../lib/legal/config';
import { getEffectiveDateLabel } from '../../lib/legal/documents';
import {
  clearPendingLegalAcceptance,
  isLegalAccepted,
} from '../../lib/legal/consent';
import { LegalDocumentModal } from './LegalDocumentModal';

interface LegalPrivacyPanelProps {
  pushEnabled: boolean;
  onPushChange: (enabled: boolean) => void;
}

function ActionRow({
  icon,
  title,
  description,
  onClick,
  href,
  tone = 'default',
  trailing,
  disabled,
}: {
  icon: React.ReactNode;
  title: string;
  description?: string;
  onClick?: () => void;
  href?: string;
  tone?: 'default' | 'danger';
  trailing?: React.ReactNode;
  disabled?: boolean;
}) {
  const className = `w-full flex items-center justify-between gap-3 text-left px-4 py-3.5 transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
    tone === 'danger' ? 'hover:bg-status-error/5' : 'hover:bg-bg-hover/50'
  }`;
  const content = (
    <>
      <div className="flex items-start gap-3 min-w-0">
        <span
          className={`mt-0.5 shrink-0 ${
            tone === 'danger' ? 'text-status-error' : 'text-brand-accent-soft'
          }`}
        >
          {icon}
        </span>
        <span className="min-w-0">
          <span
            className={`block text-sm font-medium ${
              tone === 'danger' ? 'text-status-error' : 'text-text-primary'
            }`}
          >
            {title}
          </span>
          {description && (
            <span className="block text-text-muted text-xs leading-relaxed mt-0.5">
              {description}
            </span>
          )}
        </span>
      </div>
      <span className="shrink-0 text-text-muted">
        {trailing ?? <ChevronRight size={17} />}
      </span>
    </>
  );

  if (href) {
    return (
      <a href={href} className={className}>
        {content}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className}>
      {content}
    </button>
  );
}

async function readInvokeError(error: unknown): Promise<string> {
  const context = (error as { context?: Response })?.context;
  if (context && typeof context.json === 'function') {
    try {
      const body = await context.json();
      if (body && typeof body.error === 'string' && body.error.trim()) return body.error;
    } catch {
      /* fall through to generic message */
    }
  }
  if (error instanceof Error && error.message) return error.message;
  return 'The privacy service could not complete this request.';
}

export function LegalPrivacyPanel({ pushEnabled, onPushChange }: LegalPrivacyPanelProps) {
  const { user, legalConsents, legalStatus, legalError, refreshLegalConsents } = useAuth();
  const { autoCheck, setAutoCheck, current } = useUpdates();

  const [openDoc, setOpenDoc] = useState<LegalDocType | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteDone, setDeleteDone] = useState(false);

  const allAccepted = isLegalAccepted(legalConsents);
  const history = useMemo(
    () =>
      [...legalConsents].sort(
        (a, b) => Date.parse(b.accepted_at) - Date.parse(a.accepted_at)
      ),
    [legalConsents]
  );

  async function handleRefreshHistory() {
    setRefreshing(true);
    try {
      await refreshLegalConsents();
    } finally {
      setRefreshing(false);
    }
  }

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    setExportError(null);
    setExportSuccess(null);
    try {
      const { data, error } = await supabase.functions.invoke('account-privacy', {
        body: { action: 'export' },
      });
      if (error) throw new Error(await readInvokeError(error));
      if (!data?.success || !data?.export) {
        throw new Error('The privacy service returned an incomplete export.');
      }

      const payload = data.export;
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `clipverse-data-export-${stamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      setExportSuccess(
        `Export generated at ${formatUtcTimestamp(payload.export_generated_at)}. Your browser downloaded a JSON copy of your central account data.`
      );
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Could not generate your data export. Please try again.'
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    if (deleting || deleteConfirm.trim() !== 'DELETE') return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { data, error } = await supabase.functions.invoke('account-privacy', {
        body: { action: 'delete', confirm: 'DELETE' },
      });
      if (error) throw new Error(await readInvokeError(error));
      if (!data?.success || !data?.deleted) {
        throw new Error('The privacy service did not confirm account deletion.');
      }
      setDeleteDone(true);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Could not delete your account. Nothing was confirmed deleted — please retry or contact support.'
      );
    } finally {
      setDeleting(false);
    }
  }

  async function finishDeletion() {
    clearPendingLegalAcceptance();
    try {
      localStorage.setItem('cv_switch_account', '1');
    } catch {
      /* storage unavailable */
    }
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      /* local session cleanup is best effort before reload */
    }
    window.location.assign('/');
  }

  function closeDeleteModal() {
    if (deleting || deleteDone) return;
    setDeleteOpen(false);
    setDeleteConfirm('');
    setDeleteError(null);
  }

  return (
    <Section
      title="Legal & Privacy"
      subtitle="Policies, consent history and your data rights"
    >
      <div className="card overflow-hidden">
        {/* Current acceptance status */}
        <div className="p-4 border-b border-border-default">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-brand-accent/10 border border-brand-accent/20 flex items-center justify-center shrink-0">
                <ShieldCheck size={18} className="text-brand-accent" />
              </div>
              <div className="min-w-0">
                <p className="text-text-primary text-sm font-semibold">
                  Privacy Policy &amp; Terms &amp; Conditions
                </p>
                <p className="text-text-muted text-xs leading-relaxed mt-0.5">
                  {allAccepted
                    ? `You accepted the current versions (Privacy v${LEGAL_DOCUMENTS.privacy_policy.version}, Terms v${LEGAL_DOCUMENTS.terms_conditions.version}).`
                    : legalStatus === 'error'
                      ? 'We could not verify your acceptance status right now.'
                      : 'Acceptance of the current versions is required to use CLIPVERSE.'}
                </p>
              </div>
            </div>
            <span
              className={`status-badge shrink-0 ${
                allAccepted
                  ? 'status-success'
                  : legalStatus === 'error'
                    ? 'status-error'
                    : 'status-warning'
              }`}
            >
              {allAccepted
                ? 'Accepted'
                : legalStatus === 'error'
                  ? 'Needs check'
                  : 'Required'}
            </span>
          </div>

          {(legalError || legalStatus === 'error') && (
            <div className="mt-3 flex items-start gap-2 p-3 rounded-xl bg-status-error/10 border border-status-error/25 text-status-error text-xs leading-relaxed">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <div className="flex-1">
                <p>{legalError || 'Could not refresh your legal acceptance status.'}</p>
                <button
                  type="button"
                  onClick={() => void handleRefreshHistory()}
                  disabled={refreshing}
                  className="mt-2 inline-flex items-center gap-1.5 font-semibold hover:underline disabled:opacity-60"
                >
                  {refreshing ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <RefreshCw size={12} />
                  )}
                  Retry
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Documents */}
        <div className="divide-y divide-border-default border-b border-border-default">
          <ActionRow
            icon={<FileText size={17} />}
            title={LEGAL_DOCUMENTS.privacy_policy.title}
            description={`Version ${LEGAL_DOCUMENTS.privacy_policy.version} · Effective ${getEffectiveDateLabel('privacy_policy')}`}
            onClick={() => setOpenDoc('privacy_policy')}
          />
          <ActionRow
            icon={<FileText size={17} />}
            title={LEGAL_DOCUMENTS.terms_conditions.title}
            description={`Version ${LEGAL_DOCUMENTS.terms_conditions.version} · Effective ${getEffectiveDateLabel('terms_conditions')}`}
            onClick={() => setOpenDoc('terms_conditions')}
          />
          <ActionRow
            icon={<Info size={17} />}
            title="About CLIPVERSE"
            description="Product, version, operator details and open-source license"
            onClick={() => setAboutOpen(prev => !prev)}
            trailing={aboutOpen ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
          />
        </div>

        {aboutOpen && (
          <div className="px-4 py-4 bg-bg-elevated/40 border-b border-border-default space-y-3 text-xs leading-relaxed">
            <p className="text-text-secondary">
              CLIPVERSE is an open-source (MIT License) AI-assisted short-form video
              clipping, scheduling and publishing app. It is built with React + Vite and
              Capacitor on the client, Supabase for authentication, database, storage and
              Edge Functions, a Node/Fastify cloud worker with FFmpeg, yt-dlp and
              OpenAI Whisper/GPT-4o-mini for processing, and Vercel for web hosting.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-text-muted">
              <p>
                <span className="text-text-secondary">App version:</span> {current.version}
                {current.number ? ` (build ${current.number})` : ''}
              </p>
              <p className="break-all">
                <span className="text-text-secondary">Commit:</span> {current.commit}
              </p>
              <p>
                <span className="text-text-secondary">Operator:</span>{' '}
                {LEGAL_CONFIG.operatorName}
              </p>
              <p>
                <span className="text-text-secondary">Jurisdiction:</span>{' '}
                {LEGAL_CONFIG.jurisdiction}
              </p>
              <p className="sm:col-span-2">
                <span className="text-text-secondary">Operator address:</span>{' '}
                {LEGAL_CONFIG.operatorAddress}
              </p>
              <p className="sm:col-span-2">
                <span className="text-text-secondary">Support &amp; privacy contact:</span>{' '}
                {LEGAL_CONFIG.supportEmail}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
              <a
                href="https://github.com/pruthvikannari/CLIPVERSE"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-brand-accent hover:underline"
              >
                Source code on GitHub <ExternalLink size={11} />
              </a>
              <button
                type="button"
                onClick={() => setOpenDoc('privacy_policy')}
                className="text-brand-accent hover:underline"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setOpenDoc('terms_conditions')}
                className="text-brand-accent hover:underline"
              >
                Terms &amp; Conditions
              </button>
            </div>
          </div>
        )}

        {/* Acceptance history */}
        <div className="p-4 border-b border-border-default">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Clock size={15} className="text-brand-accent-soft" />
              <p className="text-text-primary text-sm font-semibold">Acceptance History</p>
            </div>
            <button
              type="button"
              onClick={() => void handleRefreshHistory()}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 text-xs text-text-muted hover:text-text-primary disabled:opacity-60"
            >
              {refreshing ? (
                <Loader2 size={12} className="animate-spin" />
              ) : (
                <RefreshCw size={12} />
              )}
              Refresh
            </button>
          </div>

          {legalStatus === 'loading' && history.length === 0 ? (
            <p className="text-text-muted text-xs">Loading acceptance history…</p>
          ) : history.length === 0 ? (
            <p className="text-text-muted text-xs leading-relaxed">
              {legalStatus === 'error'
                ? 'Acceptance history is unavailable until the connection is restored.'
                : 'No acceptance records are stored for this account yet. You will be asked to accept the current documents before using the app.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {history.map((row, index) => {
                const meta = LEGAL_DOCUMENTS[row.doc_type];
                const isCurrentVersion = meta?.version === row.doc_version;
                return (
                  <li
                    key={`${row.id ?? index}-${row.doc_type}-${row.doc_version}`}
                    className="rounded-xl border border-border-default bg-bg-elevated/40 px-3 py-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-text-primary text-xs font-semibold">
                          {meta?.shortTitle ?? row.doc_type} · v{row.doc_version}
                        </p>
                        <p className="text-text-muted text-[11px] mt-0.5">
                          {formatUtcTimestamp(row.accepted_at)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span
                          className={`status-badge ${
                            isCurrentVersion ? 'status-success' : 'status-info'
                          }`}
                        >
                          {row.status === 'accepted' ? 'Accepted' : row.status}
                        </span>
                        {!isCurrentVersion && (
                          <span className="text-[10px] text-text-muted">Earlier version</span>
                        )}
                      </div>
                    </div>
                    <p className="text-text-muted text-[11px] mt-1">
                      Method: {consentMethodLabel(row.method)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="text-text-muted text-[11px] leading-relaxed mt-3">
            Acceptance records are stored with your account ID, document version, method and
            UTC timestamp. They are append-only in the app and are deleted with your account.
          </p>
        </div>

        {/* Privacy preferences */}
        <div className="p-4 border-b border-border-default">
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck size={15} className="text-brand-accent-soft" />
            <p className="text-text-primary text-sm font-semibold">Privacy Preferences</p>
          </div>
          <p className="text-text-muted text-xs leading-relaxed mb-2">
            Choose optional processing you control. CLIPVERSE does not use advertising cookies
            or a behavioural analytics/crash-reporting SDK.
          </p>
          <div className="divide-y divide-border-default">
            <div className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-text-primary text-sm font-medium">Push notifications</p>
                <p className="text-text-muted text-xs mt-0.5">
                  Send clip, publishing and alert notifications to registered devices.
                </p>
              </div>
              <Toggle
                checked={pushEnabled}
                onChange={onPushChange}
                label="Push notifications"
              />
            </div>
            <div className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-text-primary text-sm font-medium">
                  Automatic app update checks
                </p>
                <p className="text-text-muted text-xs mt-0.5">
                  Periodically request public release metadata from the GitHub API.
                </p>
              </div>
              <Toggle
                checked={autoCheck}
                onChange={setAutoCheck}
                label="Automatic app update checks"
              />
            </div>
          </div>
          <p className="text-text-muted text-[11px] leading-relaxed mt-1">
            Notification types can also be tuned in the Notifications section above. Withdrawing
            these optional choices does not affect your required legal acceptance of the
            Privacy Policy and Terms.
          </p>
        </div>

        {/* Data rights & actions */}
        <div className="divide-y divide-border-default">
          <div className="p-4 pb-2">
            <p className="text-text-primary text-sm font-semibold">Your Data Rights</p>
            <p className="text-text-muted text-xs leading-relaxed mt-0.5">
              Request a machine-readable copy of your central account data or permanently
              delete your CLIPVERSE account. Requests are processed for the signed-in account
              {user?.email ? ` (${user.email})` : ''}.
            </p>
          </div>
          <ActionRow
            icon={
              exporting ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Download size={17} />
              )
            }
            title={exporting ? 'Preparing your export…' : 'Request My Data'}
            description="Download a JSON copy of your profile, settings, sources, jobs, clips metadata, publishing records, analytics, notifications, reports and legal acceptances. Secrets and passwords are excluded."
            onClick={() => void handleExport()}
            disabled={exporting}
            trailing={<span className="text-xs font-medium text-brand-accent-soft">Export</span>}
          />
          <ActionRow
            icon={<Trash2 size={17} />}
            title="Delete My Account"
            description="Permanently delete your account and associated data from the central deployment. Some security logs and third-party copies may be retained as explained in the Privacy Policy."
            tone="danger"
            onClick={() => {
              setDeleteError(null);
              setDeleteConfirm('');
              setDeleteDone(false);
              setDeleteOpen(true);
            }}
            trailing={<span className="text-xs font-medium">Delete</span>}
          />
          <ActionRow
            icon={<Mail size={17} />}
            title="Contact Privacy Support"
            description={LEGAL_CONFIG.supportEmail}
            href={`mailto:${LEGAL_CONFIG.supportEmail}?subject=${encodeURIComponent(
              'CLIPVERSE privacy request'
            )}`}
            trailing={<ExternalLink size={14} />}
          />
          <ActionRow
            icon={<AlertTriangle size={17} />}
            title="Report a Privacy Concern"
            description="Open the problem report form pre-filled for a privacy or data-rights concern."
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent('clipverse:open-report-modal', {
                  detail: {
                    category: 'Privacy / Data Concern',
                    requestType: 'Privacy / Data Rights Request',
                  },
                })
              )
            }
          />
        </div>

        {exportError && (
          <div
            role="alert"
            className="mx-4 mb-4 flex items-start gap-2 p-3 rounded-xl bg-status-error/10 border border-status-error/25 text-status-error text-xs leading-relaxed"
          >
            <AlertCircle size={14} className="shrink-0 mt-0.5" />
            <span>{exportError}</span>
          </div>
        )}
        {exportSuccess && (
          <div
            role="status"
            className="mx-4 mb-4 flex items-start gap-2 p-3 rounded-xl bg-status-success/10 border border-status-success/25 text-status-success text-xs leading-relaxed"
          >
            <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
            <span>{exportSuccess}</span>
          </div>
        )}
      </div>

      <LegalDocumentModal docType={openDoc} onClose={() => setOpenDoc(null)} />

      {deleteOpen && (
        <div
          className="fixed inset-0 z-[95] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="Delete your CLIPVERSE account"
        >
          <div className="w-full sm:max-w-md bg-bg-secondary border border-border-default rounded-t-[1.75rem] sm:rounded-3xl p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto">
            {deleteDone ? (
              <>
                <div className="flex items-center gap-2 text-status-success">
                  <CheckCircle2 size={20} />
                  <h2 className="font-display text-xl font-bold text-text-primary">
                    Account deleted
                  </h2>
                </div>
                <p className="text-text-secondary text-sm leading-relaxed">
                  Your CLIPVERSE account and central data have been deleted. Minimal
                  security/audit records and provider backups may remain for their
                  configured retention periods, and posts already published to third-party
                  platforms must be managed there. A separate workspace Supabase project you
                  own was not deleted.
                </p>
                <button
                  type="button"
                  onClick={() => void finishDeletion()}
                  className="btn-primary w-full py-3 text-sm"
                >
                  Continue to sign in
                </button>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 text-status-error">
                    <Trash2 size={19} />
                    <h2 className="font-display text-xl font-bold text-text-primary">
                      Delete your account?
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    disabled={deleting}
                    className="w-8 h-8 rounded-full border border-border-strong flex items-center justify-center text-text-secondary hover:text-text-primary disabled:opacity-50"
                    aria-label="Close delete account dialog"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="rounded-xl border border-status-error/25 bg-status-error/5 p-3 text-xs text-text-secondary leading-relaxed space-y-1.5">
                  <p className="text-status-error font-semibold">
                    This permanently deletes your central CLIPVERSE account and:
                  </p>
                  <p>
                    • Your profile, settings, push tokens, sources, discovered videos, jobs,
                    clips metadata, social connections/tokens, publishing and analytics rows,
                    notifications, workspace connections, legal consents and problem reports.
                  </p>
                  <p>• Clip, thumbnail and report screenshot files under your user folder.</p>
                  <p className="pt-1 text-text-muted">
                    Not deleted automatically: posts already published to social platforms, a
                    separate workspace Supabase project you own, and minimal security/audit
                    logs and backups retained for their rotation periods. This cannot be
                    undone. The last active Admin cannot self-delete.
                  </p>
                </div>

                <div>
                  <label htmlFor="delete-confirm" className="label-caps block mb-1.5">
                    Type DELETE to confirm
                  </label>
                  <input
                    id="delete-confirm"
                    type="text"
                    value={deleteConfirm}
                    onChange={e => setDeleteConfirm(e.target.value)}
                    placeholder="DELETE"
                    autoComplete="off"
                    disabled={deleting}
                    className="input-field py-2.5 text-sm"
                  />
                </div>

                {deleteError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-xl bg-status-error/10 border border-status-error/25 text-status-error text-xs leading-relaxed"
                  >
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    <span>{deleteError}</span>
                  </div>
                )}

                <div className="flex flex-col-reverse sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    disabled={deleting}
                    className="btn-secondary flex-1 py-3 text-sm disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={deleting || deleteConfirm.trim() !== 'DELETE'}
                    className="btn-danger flex-1 py-3 text-sm disabled:opacity-50"
                  >
                    {deleting ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Trash2 size={16} />
                    )}
                    {deleting ? 'Deleting account…' : 'Permanently delete'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}
