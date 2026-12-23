import React from 'react';
import { Download, X } from 'lucide-react';
import { useUpdates } from '../contexts/UpdateContext';

/**
 * Non-blocking strip shown in the shell as soon as a newer version is published.
 * Downloads directly in-app without redirecting to an external browser.
 */
export function UpdateBanner() {
  const { status, release, isDismissed, dismiss } = useUpdates();

  if (status !== 'available' || !release || isDismissed) return null;

  const target = release.downloadUrl;
  const versionLabel = release.version ? `v${release.version}` : '';

  const handleDownload = () => {
    if (!target) return;
    const link = document.createElement('a');
    link.href = target;
    link.download = release.downloadName || 'CLIPVERSE-update.apk';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="shrink-0 bg-brand-accent text-ink px-4 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-2 flex items-center gap-2.5 text-xs font-semibold"
    >
      <Download size={15} className="shrink-0" aria-hidden="true" />
      <span className="flex-1 min-w-0 break-words">
        Update available{versionLabel ? ` · ${versionLabel}` : ''}
      </span>
      {target && (
        <button
          type="button"
          onClick={handleDownload}
          className="shrink-0 rounded-pill bg-ink text-brand-accent px-3 py-1.5 text-[11px] font-bold"
        >
          Download
        </button>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss update notice"
        className="shrink-0 p-1 rounded-full hover:bg-black/10"
      >
        <X size={15} />
      </button>
    </div>
  );
}
