import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Web preview only: keep the app on the device after the first visit (see scripts/make-service-worker.mjs). */
export function registerServiceWorker(): void {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (typeof location !== 'undefined' && location.hostname === 'localhost') return; // keep local previews uncached
  const base = (Constants.expoConfig?.experiments?.baseUrl ?? '').replace(/\/$/, '');
  navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch(() => undefined);
}
