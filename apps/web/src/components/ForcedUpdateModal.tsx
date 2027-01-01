import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  AlertTriangle,
  Download,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useUpdates } from '../contexts/UpdateContext';
import { startApkDownload } from '../lib/updates/download';
import { Logo } from './brand/Logo';

/**
 * Non-dismissible blocking screen shown in the Android app whenever the
 * installed APK is older than the latest published release. There is no close
 * button: the user must install the latest APK to continue using the app.
 * Android's hardware back button exits the app instead of navigating around
 * the lock screen.
 */
export function ForcedUpdateModal() {
  const { release, current, status, error, checkNow, forceUpdate } = useUpdates();
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const isAndroid = Capacitor.getPlatform() === 'android';

  useEffect(() => {
    if (!isAndroid) return;
    let disposed = false;
    let removeListener: (() => void) | undefined;

    void CapacitorApp.addListener('backButton', () => {
      void CapacitorApp.exitApp();
    })
      .then(handle => {
        if (disposed) {
          void handle.remove();
        } else {
          removeListener = () => void handle.remove();
        }
      })
      .catch(() => {
        /* plugin unavailable in a web preview */
      });

    return () => {
      disposed = true;
      removeListener?.();
    };
  }, [isAndroid]);

  if (!forceUpdate || !release) return null;

  const latestVersionLabel = release.version ? `v${release.version}` : 'latest version';
  const installedVersionLabel = `v${current.version}`;
  const checking = status === 'checking';
  const displayError = downloadError || error;

  async function handleDownload() {
    if (!release?.downloadUrl || downloading) return;
    setDownloadError(null);
    setDownloading(true);
    try {
      await startApkDownload(
        release.downloadUrl,
        release.downloadName || 'CLIPVERSE-latest.apk'
      );
    } catch {
      setDownloadError(
        'Could not open the download link. Check your connection and try again.'
      );
    } finally {
      window.setTimeout(() => setDownloading(false), 1500);
    }
  }

  async function handleExit() {
    try {
      await CapacitorApp.exitApp();
    } catch {
      /* browser fallback: there is nothing else to do */
    }
  }

  return (
    <div className="fixed inset-0 z-[120] overflow-y-auto bg-bg-primary">
      <div className="pointer-events-none absolute inset-0 bg-glow-lime" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-glow-blue" aria-hidden="true" />

      <div className="relative z-10 min-h-full flex items-center justify-center p-4 sm:p-6 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="forced-update-title"
          aria-describedby="forced-update-description"
          className="w-full max-w-md card-accent p-5 sm:p-7 space-y-5 shadow-2xl animate-fade-in"
        >
          <div className="flex items-center justify-between gap-3">
            <Logo size="sm" />
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-status-warning bg-status-warning/10 border border-status-warning/25 px-2.5 py-1 rounded-pill">
              <Lock size={12} /> Update required
            </span>
          </div>

          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-status-warning/10 border border-status-warning/25 flex items-center justify-center shrink-0">
              <AlertTriangle size={22} className="text-status-warning" />
            </div>
            <div className="min-w-0">
              <h1
                id="forced-update-title"
                className="font-display text-2xl sm:text-[1.65rem] font-bold text-text-primary leading-tight"
              >
                Update required to continue
              </h1>
              <p className="text-text-muted text-xs mt-1.5">
                Installed {installedVersionLabel} · Latest {latestVersionLabel}
              </p>
            </div>
          </div>

          <p
            id="forced-update-description"
            className="text-text-secondary text-sm leading-relaxed"
          >
            You&apos;re using an older version of CLIPVERSE that is no longer
            supported. Download and install the latest version to keep using the
            app. This screen stays until the update is installed.
          </p>

          {!release.downloadUrl && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-status-warning/10 border border-status-warning/25 text-status-warning text-xs leading-relaxed">
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>
                No APK download was found in the latest release. Check again in a
                moment.
              </span>
            </div>
          )}

          {displayError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-status-error/10 border border-status-error/25 text-status-error text-xs leading-relaxed"
            >
              <AlertTriangle size={15} className="shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void handleDownload()}
              disabled={!release.downloadUrl || downloading}
              className="btn-primary w-full py-3.5 text-sm disabled:opacity-60"
            >
              {downloading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Download size={16} />
              )}
              {downloading
                ? 'Opening download…'
                : release.version
                  ? `Download latest (v${release.version})`
                  : 'Download latest version'}
            </button>

            <button
              type="button"
              onClick={() => void checkNow()}
              disabled={checking}
              className="btn-secondary w-full py-3 text-sm disabled:opacity-60"
            >
              {checking ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <RefreshCw size={16} />
              )}
              {checking ? 'Checking for updates…' : 'Check again'}
            </button>
          </div>

          <div className="rounded-2xl border border-border-default bg-bg-elevated/40 p-3.5 text-xs text-text-secondary leading-relaxed">
            Download the direct APK for the latest published release, then open
            it to install over your current app. Your account and data are kept.
          </div>

          {isAndroid && (
            <button
              type="button"
              onClick={() => void handleExit()}
              className="w-full inline-flex items-center justify-center gap-1.5 text-xs text-text-muted hover:text-text-primary py-1"
            >
              <LogOut size={13} /> Exit app
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
