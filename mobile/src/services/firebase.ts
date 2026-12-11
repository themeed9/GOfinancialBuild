/**
 * Firebase counts registered and daily-active testers (no money data).
 *
 * The values are the public web config of the GOfinancial Firebase project
 * (console: Project settings → Your apps → GoWeb). They are not secrets: they
 * ship inside every web and phone build anyway, and access is controlled by
 * the Firestore rules in mobile/firebase/firestore.rules.
 *
 * EXPO_PUBLIC_FIREBASE_* environment values, when set, override the defaults
 * (e.g. a separate Firebase project for development).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, getReactNativePersistence, initializeAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyClN70gmGQalIDz2C17WqixXLV9zJ9IagE',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'gofinancial-78d53.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'gofinancial-78d53',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:1090419656417:web:a5d0d8d789c31f388b59a0',
};

// Demo-data builds are for previews and automated checks: they must never
// add fake testers to the real counts.
const DEMO_BUILD = process.env.EXPO_PUBLIC_DEMO_DATA === '1';

export function isFirebaseConfigured(): boolean {
  return !DEMO_BUILD && Boolean(config.apiKey && config.projectId && config.appId);
}

interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}

let services: FirebaseServices | null = null;

/** Lazily starts Firebase; returns null when the app is not configured. */
export function firebase(): FirebaseServices | null {
  if (!isFirebaseConfigured()) return null;
  if (services) return services;
  const app = getApps().length ? getApp() : initializeApp(config);
  let auth: Auth;
  try {
    // Keeps the anonymous user signed in across app restarts.
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    auth = getAuth(app); // already initialised (fast refresh)
  }
  services = { app, auth, db: getFirestore(app) };
  return services;
}
