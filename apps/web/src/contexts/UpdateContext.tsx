import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import {
  isForceUpdateRequired,
  isUpdateAvailable,
  type LocalBuild,
  type ReleaseInfo,
} from '../lib/updates/core';
import {
  AUTO_CHECK_INTERVAL_MS,
  CURRENT_BUILD,
  fetchLatestRelease,
  readAutoCheck,
  readCachedRelease,
  readDismissed,
  readLastCheck,
  releaseKey,
  writeAutoCheck,
  writeCachedRelease,
  writeDismissed,
  writeLastCheck,
} from '../lib/updates';

export type UpdateStatus = 'idle' | 'checking' | 'available' | 'current' | 'error';

interface UpdateContextValue {
  status: UpdateStatus;
  release: ReleaseInfo | null;
  error: string | null;
  current: LocalBuild & { version: string; number: string };
  lastChecked: number | null;
  autoCheck: boolean;
  setAutoCheck: (enabled: boolean) => void;
  checkNow: () => Promise<void>;
  dismiss: () => void;
  isDismissed: boolean;
  /** Android only: true when an installed build is behind the latest release. */
  forceUpdate: boolean;
}

const UpdateContext = createContext<UpdateContextValue | null>(null);

function initialCachedRelease(): ReleaseInfo | null {
  const cached = readCachedRelease();
  return cached && isUpdateAvailable(CURRENT_BUILD, cached) ? cached : null;
}

export function UpdateProvider({ children }: { children: ReactNode }) {
  const isNativeAndroid = Capacitor.getPlatform() === 'android';
  const [status, setStatus] = useState<UpdateStatus>(() =>
    initialCachedRelease() ? 'available' : 'idle'
  );
  const [release, setRelease] = useState<ReleaseInfo | null>(() => initialCachedRelease());
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<number | null>(() => readLastCheck());
  const [autoCheck, setAutoCheckState] = useState<boolean>(() => readAutoCheck());
  const [dismissedKey, setDismissedKey] = useState<string | null>(() => readDismissed());

  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const checkNow = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setStatus('checking');
    setError(null);

    const result = await fetchLatestRelease();
    inFlight.current = false;
    if (!mounted.current) return;

    if (result.error) {
      setError(result.error);
      // A failed background check must not hide a known update.
      setStatus(previous => (previous === 'available' ? previous : 'error'));
      return;
    }

    if (result.release) {
      writeCachedRelease(result.release);
    } else {
      writeCachedRelease(null);
    }
    setRelease(result.release);
    const now = Date.now();
    setLastChecked(now);
    writeLastCheck(now);
    setStatus(result.updateAvailable ? 'available' : 'current');
  }, []);

  // First check shortly after launch, then rely on foreground re-checks.
  // Android builds always check immediately, ignoring the optional auto-check
  // toggle, so an outdated APK cannot skip the required update screen.
  useEffect(() => {
    if (isNativeAndroid) {
      const timer = window.setTimeout(() => {
        void checkNow();
      }, 0);
      return () => window.clearTimeout(timer);
    }

    if (!autoCheck) return;
    const last = readLastCheck();
    if (last && Date.now() - last < AUTO_CHECK_INTERVAL_MS) return;

    const timer = window.setTimeout(() => {
      void checkNow();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [autoCheck, checkNow, isNativeAndroid]);

  // Phones are rarely open for six hours straight; re-check on foreground.
  // Android checks more eagerly (and also on Capacitor app resume) because a
  // published update must lock older installs as soon as they become visible.
  useEffect(() => {
    function maybeCheck() {
      if (document.visibilityState !== 'visible') return;
      const last = readLastCheck();
      if (isNativeAndroid) {
        if (!last || Date.now() - last >= 60_000) void checkNow();
        return;
      }
      if (!autoCheck) return;
      if (!last || Date.now() - last >= AUTO_CHECK_INTERVAL_MS) void checkNow();
    }

    document.addEventListener('visibilitychange', maybeCheck);
    window.addEventListener('focus', maybeCheck);

    if (!isNativeAndroid) {
      return () => {
        document.removeEventListener('visibilitychange', maybeCheck);
        window.removeEventListener('focus', maybeCheck);
      };
    }

    let disposed = false;
    let removeAppStateListener: (() => void) | undefined;
    void CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) maybeCheck();
    })
      .then(handle => {
        if (disposed) {
          void handle.remove();
        } else {
          removeAppStateListener = () => void handle.remove();
        }
      })
      .catch(() => {
        /* plugin unavailable in a web preview */
      });

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', maybeCheck);
      window.removeEventListener('focus', maybeCheck);
      removeAppStateListener?.();
    };
  }, [autoCheck, checkNow, isNativeAndroid]);

  // Keep retrying periodically on Android so an offline launch that later
  // regains connectivity still picks up the required update.
  useEffect(() => {
    if (!isNativeAndroid) return;
    const timer = window.setInterval(() => {
      void checkNow();
    }, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [checkNow, isNativeAndroid]);

  const setAutoCheck = useCallback(
    (enabled: boolean) => {
      writeAutoCheck(enabled);
      setAutoCheckState(enabled);
      if (enabled) void checkNow();
    },
    [checkNow]
  );

  const dismiss = useCallback(() => {
    const key = releaseKey(release);
    if (!key) return;
    writeDismissed(key);
    setDismissedKey(key);
  }, [release]);

  const currentKey = releaseKey(release);
  const isDismissed = Boolean(currentKey && dismissedKey === currentKey);
  // Derived from the release itself, not the transient checking status, so the
  // blocking screen never flickers away while a re-check is in flight.
  const forceUpdate = isForceUpdateRequired(
    Capacitor.getPlatform(),
    CURRENT_BUILD,
    release
  );

  return (
    <UpdateContext.Provider
      value={{
        status,
        release,
        error,
        current: CURRENT_BUILD,
        lastChecked,
        autoCheck,
        setAutoCheck,
        checkNow,
        dismiss,
        isDismissed,
        forceUpdate,
      }}
    >
      {children}
    </UpdateContext.Provider>
  );
}

export function useUpdates(): UpdateContextValue {
  const ctx = useContext(UpdateContext);
  if (!ctx) throw new Error('useUpdates must be used within UpdateProvider');
  return ctx;
}
