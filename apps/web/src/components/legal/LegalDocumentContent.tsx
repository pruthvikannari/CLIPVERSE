import React from 'react';
import type { LegalDocument } from '../../lib/legal/documents';
import { getEffectiveDateLabel } from '../../lib/legal/documents';

export function LegalDocumentBody({
  doc,
  compact = false,
}: {
  doc: LegalDocument;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'space-y-5' : 'space-y-7'}>
      {doc.sections.map(section => (
        <section key={section.id} id={section.id} className="scroll-mt-24">
          <h2 className="font-display text-[1.05rem] sm:text-lg font-bold tracking-[-0.01em] text-text-primary mb-2.5">
            {section.heading}
          </h2>
          {section.paragraphs?.map((paragraph, index) => (
            <p
              key={index}
              className="text-text-secondary text-[13px] sm:text-sm leading-relaxed mb-2.5 last:mb-0 whitespace-pre-line"
            >
              {paragraph}
            </p>
          ))}
          {section.bullets && section.bullets.length > 0 && (
            <ul className="mt-2 space-y-2">
              {section.bullets.map((bullet, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2.5 text-text-secondary text-[13px] sm:text-sm leading-relaxed"
                >
                  <span
                    aria-hidden="true"
                    className="mt-[0.45rem] w-1.5 h-1.5 rounded-full bg-brand-accent/80 shrink-0"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

export function LegalDocumentMetaLine({ doc }: { doc: LegalDocument }) {
  return (
    <p className="text-text-muted text-xs">
      Version {doc.version} · Effective {getEffectiveDateLabel(doc.type)}
    </p>
  );
}
