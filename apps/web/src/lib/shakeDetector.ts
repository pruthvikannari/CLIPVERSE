/**
 * Accelerometer-based Shake-to-Report detector for mobile browsers and Capacitor WebViews.
 * Includes configurable sensitivity, 2.5s cooldown, background suppression, and
 * iOS/Android motion permission handling.
 */

export type ShakeSensitivity = 'low' | 'medium' | 'high';

const SENSITIVITY_THRESHOLD: Record<ShakeSensitivity, number> = {
  low: 28,
  medium: 20,
  high: 14,
};

const STORAGE_ENABLED_KEY = 'clipverse.shake_report_enabled';
const STORAGE_SENSITIVITY_KEY = 'clipverse.shake_report_sensitivity';

export function isShakeSupported(): boolean {
  return typeof window !== 'undefined' && 'DeviceMotionEvent' in window;
}

export function getShakeEnabled(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setShakeEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_ENABLED_KEY, String(enabled));
    window.dispatchEvent(new CustomEvent('clipverse:shake-config'));
  } catch {
    // Ignore storage quota errors
  }
}

export function getShakeSensitivity(): ShakeSensitivity {
  try {
    const raw = localStorage.getItem(STORAGE_SENSITIVITY_KEY);
    if (raw === 'low' || raw === 'medium' || raw === 'high') return raw;
  } catch {
    // Ignore
  }
  return 'medium';
}

export function setShakeSensitivity(sensitivity: ShakeSensitivity): void {
  try {
    localStorage.setItem(STORAGE_SENSITIVITY_KEY, sensitivity);
    window.dispatchEvent(new CustomEvent('clipverse:shake-config'));
  } catch {
    // Ignore
  }
}

export async function requestMotionPermission(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!isShakeSupported()) return 'unsupported';
  const dm = DeviceMotionEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof dm.requestPermission === 'function') {
    try {
      return await dm.requestPermission();
    } catch {
      return 'denied';
    }
  }
  return 'granted';
}

export function subscribeShakeGesture(
  onShake: () => void,
  options?: { cooldownMs?: number; isModalOpen?: () => boolean }
): () => void {
  if (!isShakeSupported()) return () => {};

  const cooldownMs = options?.cooldownMs ?? 2500;
  let lastTrigger = 0;
  let lastX: number | null = null;
  let lastY: number | null = null;
  let lastZ: number | null = null;
  let lastSampleTime = 0;
  let consecutivePeaks = 0;

  const handleMotion = (event: DeviceMotionEvent) => {
    if (document.visibilityState !== 'visible') return;
    if (!getShakeEnabled()) return;
    if (options?.isModalOpen?.()) return;

    const acc = event.accelerationIncludingGravity ?? event.acceleration;
    if (!acc) return;
    const x = acc.x ?? 0;
    const y = acc.y ?? 0;
    const z = acc.z ?? 0;

    const now = Date.now();
    if (now - lastSampleTime < 80) return;

    if (lastX !== null && lastY !== null && lastZ !== null) {
      const delta = Math.abs(x - lastX) + Math.abs(y - lastY) + Math.abs(z - lastZ);
      const threshold = SENSITIVITY_THRESHOLD[getShakeSensitivity()];

      if (delta > threshold) {
        consecutivePeaks += 1;
        if (consecutivePeaks >= 2 && now - lastTrigger > cooldownMs) {
          lastTrigger = now;
          consecutivePeaks = 0;
          onShake();
        }
      } else if (now - lastSampleTime > 300) {
        consecutivePeaks = 0;
      }
    }

    lastX = x;
    lastY = y;
    lastZ = z;
    lastSampleTime = now;
  };

  window.addEventListener('devicemotion', handleMotion);
  return () => window.removeEventListener('devicemotion', handleMotion);
}
