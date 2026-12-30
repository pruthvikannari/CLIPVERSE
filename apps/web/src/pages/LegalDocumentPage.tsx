import React from 'react';
import { ArrowLeft, FileText, Mail, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { LegalDocType } from '../lib/legal/config';
import { getLegalDocument, getEffectiveDateLabel } from '../lib/legal/documents';
import { LegalDocumentBody } from '../components/legal/LegalDocumentContent';
import { Logo } from '../components/brand/Logo';

/**
 * Public legal document route (`/privacy` and `/terms`).
 *
 * Rendered outside the authenticated app shell so it is reachable without an
 * account and can be used as the Privacy Policy / Terms URL for OAuth branding.
 */
export function LegalDocumentPage({ docType }: { docType: LegalDocType }) {
  const doc = getLegalDocument(docType);
  const otherType: LegalDocType =
    docType === 'privacy_policy' ? 'terms_conditions' : 'privacy_policy';
  const otherDoc = getLegalDocument(otherType);
  const otherPath = otherType === 'privacy_policy' ? '/privacy' : '/terms';

  return (
    <div className="h-full overflow-y-auto bg-bg-primary relative">
      <div className="pointer-events-none absolute inset-0 bg-glow-lime" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-glow-blue" aria-hidden="true" />

      <div className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 pt-[calc(1.5rem+env(safe-area-inset-top,0px))] pb-[calc(3rem+env(safe-area-inset-bottom,0px))]">
        <header className="flex items-center justify-between gap-3 mb-8">
          <Logo size="md" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary border border-border-strong rounded-pill px-3.5 py-2 transition-colors"
          >
            <ArrowLeft size={14} /> Back to CLIPVERSE
          </Link>
        </header>

        <div className="card-accent p-5 sm:p-8 mb-6">
          <div className="flex items-center gap-2 text-brand-accent mb-3">
            <ShieldCheck size={16} />
            <span className="label-caps text-brand-accent">Public legal page</span>
          </div>
          <h1 className="display-text text-[2rem] sm:text-[2.75rem] text-text-primary">
            {doc.title}
          </h1>
          <p className="text-text-secondary text-sm sm:text-[15px] leading-relaxed mt-3 max-w-3xl">
            {doc.summary}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-4 text-xs text-text-muted">
            <span className="inline-flex items-center gap-1.5">
              <FileText size={13} /> Version {doc.version}
            </span>
            <span>Effective {getEffectiveDateLabel(docType)}</span>
            <span>Operator: {doc.operator.operatorName}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_220px] gap-6 items-start">
          <article className="card p-5 sm:p-7">
            <LegalDocumentBody doc={doc} />
            <div className="mt-8 pt-5 border-t border-border-default space-y-2 text-xs text-text-muted leading-relaxed">
              <p>
                Questions or requests: <span className="text-text-secondary">{doc.operator.supportEmail}</span>
              </p>
              <p>
                Grievance Officer: {doc.operator.grievanceOfficer} ·{' '}
                <span className="text-text-secondary">{doc.operator.grievanceEmail}</span>
              </p>
            </div>
          </article>

          <aside className="card p-4 space-y-3 lg:sticky lg:top-5">
            <p className="label-caps">On this page</p>
            <nav aria-label="Document sections" className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1">
              {doc.sections.map(section => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="block text-xs text-text-secondary hover:text-brand-accent leading-snug py-0.5 transition-colors"
                >
                  {section.heading}
                </a>
              ))}
            </nav>
            <div className="pt-3 border-t border-border-default space-y-2">
              <Link
                to={otherPath}
                className="block text-xs font-medium text-brand-accent hover:underline"
              >
                {otherDoc.title} →
              </Link>
              <a
                href={`mailto:${doc.operator.supportEmail}?subject=${encodeURIComponent(
                  `${doc.operator.productName} ${doc.shortTitle} question`
                )}`}
                className="inline-flex items-center gap-1.5 text-xs text-text-secondary hover:text-text-primary"
              >
                <Mail size={12} /> Contact support
              </a>
            </div>
          </aside>
        </div>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 text-[11px] text-text-muted">
          <p>
            © {new Date().getFullYear()} {doc.operator.productName}. Open-source software under the MIT License.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-text-secondary">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-text-secondary">Terms &amp; Conditions</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
