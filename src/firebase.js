import { initializeApp } from 'firebase/app';

const requiredKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
];

const missingKeys = requiredKeys.filter((key) => {
  const value = import.meta.env[key]?.trim();
  return !value || /^your[-_]/i.test(value);
});
export const isFirebaseConfigured = missingKeys.length === 0;

const firebaseConfig = isFirebaseConfigured ? {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
} : null;

export const app = firebaseConfig ? initializeApp(firebaseConfig) : null;
export default app;

/**
 * App Check proves that requests come from this site, which stops scripted
 * fake sign-ups. It switches on when a reCAPTCHA Enterprise site key is set
 * (VITE_RECAPTCHA_SITE_KEY) and is then enforced in the Firebase console.
 */
let appCheckPromise = null;
export function ensureAppCheck() {
  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY?.trim();
  if (!app || !siteKey) return Promise.resolve();
  appCheckPromise ??= import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaEnterpriseProvider }) => {
    initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true });
  });
  return appCheckPromise;
}
