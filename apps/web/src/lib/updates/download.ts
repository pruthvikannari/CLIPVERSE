import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';

/**
 * Opens the direct APK URL from the latest GitHub release.
 *
 * On native Android a Custom Tab/download-capable browser handles the APK
 * attachment more reliably than an anchor click inside the WebView. On web the
 * anchor download keeps the user in the page.
 */
export async function startApkDownload(
  url: string,
  filename = 'CLIPVERSE-latest.apk'
): Promise<void> {
  if (!url) return;

  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({ url });
      return;
    } catch {
      /* fall through to anchor download */
    }
  }

  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'CLIPVERSE-latest.apk';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
