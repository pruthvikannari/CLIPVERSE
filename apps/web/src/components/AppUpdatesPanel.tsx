import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AlertCircle, CheckCircle, ChevronDown, ChevronUp, Download, RefreshCw } from 'lucide-react';
import { Section, Toggle } from './ui';
import { useUpdates } from '../contexts/UpdateContext';
import { formatRelativeTime, formatUserFriendlyNotes } from '../lib/updates/core';

const PLATFORM_LABEL: Record<string, string> = {
  android: 'Android App',
  ios: 'iOS App',
  web: 'Web App',
};

function triggerInAppDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function AppUpdatesPanel() {
  const {
    status,
    release,
    error,
    current,
    lastChecked,
    autoCheck,
    setAutoCheck,
    checkNow,
  } = useUpdates();

  const [notesOpen, setNotesOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const isChecking = status === 'checking';
  const downloadUrl = release?.downloadUrl ?? null;
  const platform = Capacitor.getPlatform();
  const versionName = release?.version ? `v${release.version}` : release?.title || '';
  const friendlyNotes = formatUserFriendlyNotes(release?.notes);

  const handleDownload = () => {
    if (!downloadUrl || downloading) return;
    setDownloading(true);
    try {
      triggerInAppDownload(downloadUrl, release?.downloadName || 'CLIPVERSE-update.apk');
    } finally {
      window.setTimeout(() => setDownloading(false), 1800);
    }
  };

  return (
    <Section title="App updates">
      <div className="card p-4 space-y-3">
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="min-w-0">
            <p className="text-text-primary text-sm font-medium break-words">Installed version</p>
            <p className="text-text-muted text-xs mt-0.5 break-words">
              {PLATFORM_LABEL[platform] ?? platform}
            </p>
          </div>
          <span className="text-text-primary text-sm font-semibold shrink-0">
            v{current.version}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 py-3 border-t border-border-default">
          <div className="min-w-0">
            <p className="text-text-primary text-sm font-medium break-words">Check automatically</p>
            <p className="text-text-muted text-xs mt-0.5 break-words">
              Checks for new app versions in the background.
            </p>
          </div>
          <Toggle
            checked={autoCheck}
            onChange={setAutoCheck}
            label="Check for updates automatically"
          />
        </div>

        <div className="pt-3 border-t border-border-default">
          <button
            type="button"
            onClick={() => void checkNow()}
            disabled={isChecking}
            className="btn-secondary w-full py-3 text-sm disabled:opacity-60"
          >
            <RefreshCw size={16} className={isChecking ? 'animate-spin' : undefined} />
            {isChecking ? 'Checking for updates…' : 'Check for updates'}
          </button>

          <p className="text-text-muted text-xs mt-2 text-center break-words">
            Last checked: {formatRelativeTime(lastChecked)}
          </p>

          {status === 'available' && release && (
            <div className="mt-3 p-3.5 rounded-xl bg-brand-accent/10 border border-brand-accent/35 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-brand-accent text-sm font-semibold flex items-center gap-2 break-words">
                  <Download size={15} className="shrink-0" />
                  <span>Update available{versionName ? ` · ${versionName}` : ''}</span>
                </p>
              </div>

              {downloadUrl && (
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={downloading}
                  className="btn-primary w-full py-2.5 text-sm disabled:opacity-70"
                >
                  <Download size={16} />
                  {downloading ? 'Starting download…' : 'Download update'}
                </button>
              )}

              <div>
                <button
                  type="button"
                  onClick={() => setNotesOpen(prev => !prev)}
                  aria-expanded={notesOpen}
                  className="w-full flex items-center justify-between gap-2 text-text-secondary hover:text-text-primary text-xs font-medium py-1.5 px-1 transition-colors"
                >
                  <span>What changed</span>
                  {notesOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {notesOpen && (
                  <div className="mt-1.5 p-3 rounded-lg bg-bg-primary/70 border border-border-subtle text-text-secondary text-xs leading-relaxed whitespace-pre-line break-words">
                    {friendlyNotes || 'Bug fixes, performance improvements, and smoother UI experience.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {status === 'current' && (
            <p className="mt-3 flex items-center justify-center gap-2 text-status-success text-xs break-words">
              <CheckCircle size={14} className="shrink-0" />
              <span>You are on the latest version.</span>
            </p>
          )}

          {status === 'error' && error && (
            <p className="mt-3 flex items-start justify-center gap-2 text-status-error text-xs leading-relaxed break-words">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </p>
          )}
        </div>
      </div>
    </Section>
  );
}
