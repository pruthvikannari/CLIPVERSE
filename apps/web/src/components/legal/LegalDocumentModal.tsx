import React, { useEffect } from 'react';
import { X, FileText, ExternalLink } from 'lucide-react';
import type { LegalDocType } from '../../lib/legal/config';
import { getLegalDocument } from '../../lib/legal/documents';
import { LegalDocumentBody, LegalDocumentMetaLine } from './LegalDocumentContent';

export function LegalDocumentModal({
  docType,
  onClose,
}: {
  docType: LegalDocType | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!docType) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docType, onClose]);

  if (!docType) return null;
  const doc = getLegalDocument(docType);
  const publicPath = docType === 'privacy_policy' ? '/privacy' : '/terms';

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={doc.title}
    >
      <div className="w-full sm:max-w-3xl max-h-[92vh] bg-bg-secondary border border-border-default rounded-t-[1.75rem] sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-border-default shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-brand-accent mb-1">
              <FileText size={15} />
              <span className="label-caps text-brand-accent">Legal document</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-text-primary">
              {doc.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <LegalDocumentMetaLine doc={doc} />
              <a
                href={publicPath}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-brand-accent hover:underline"
              >
                Public page <ExternalLink size={11} />
              </a>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-border-strong flex items-center justify-center text-text-secondary hover:text-text-primary shrink-0"
            aria-label="Close legal document"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          <p className="text-text-secondary text-sm leading-relaxed mb-5">{doc.summary}</p>
          <LegalDocumentBody doc={doc} compact />
          <div className="mt-6 pt-4 border-t border-border-default text-[11px] text-text-muted leading-relaxed">
            Contact: {doc.operator.supportEmail} · Effective {new Date(`${doc.effectiveDate}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-border-default shrink-0">
          <button type="button" onClick={onClose} className="btn-primary w-full py-3 text-sm">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
