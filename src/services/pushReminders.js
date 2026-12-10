import {
  collection, doc, getDocs, query, serverTimestamp, setDoc, where, writeBatch,
} from 'firebase/firestore';
import { app } from '../firebase';
import { db } from '../firebaseDb';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim();

async function tokenId(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function reminderOptions(warningDays, locale) {
  let timezone = 'UTC';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || timezone;
  } catch {
    // Keep a valid timezone for browsers without locale metadata.
  }
  return {
    timezone,
    warningDays: Math.max(1, Math.min(30, Number(warningDays) || 2)),
    locale: ['sl', 'en', 'de', 'it', 'hr'].includes(locale) ? locale : 'sl',
  };
}

export async function registerServerReminders(uid, warningDays, locale) {
  if (!VAPID_KEY || !app || !db || !('serviceWorker' in navigator)) return false;
  const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
  if (!(await isSupported())) return false;
  const registration = await navigator.serviceWorker.getRegistration()
    || await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) throw new Error('messaging-token-unavailable');
  await setDoc(doc(db, 'pushTokens', await tokenId(token)), {
    uid,
    token,
    ...reminderOptions(warningDays, locale),
    enabled: true,
    updatedAt: serverTimestamp(),
  });
  return true;
}

export async function updateServerReminderOptions(uid, warningDays, locale) {
  if (!db) return;
  const snapshot = await getDocs(query(collection(db, 'pushTokens'), where('uid', '==', uid)));
  const options = reminderOptions(warningDays, locale);
  for (let start = 0; start < snapshot.docs.length; start += 450) {
    const batch = writeBatch(db);
    snapshot.docs.slice(start, start + 450).forEach((item) => batch.update(item.ref, {
      ...options,
      updatedAt: serverTimestamp(),
    }));
    await batch.commit();
  }
}

export async function disableServerReminders(uid) {
  if (!db) return;
  const snapshot = await getDocs(query(collection(db, 'pushTokens'), where('uid', '==', uid)));
  for (let start = 0; start < snapshot.docs.length; start += 450) {
    const batch = writeBatch(db);
    snapshot.docs.slice(start, start + 450).forEach((item) => batch.set(item.ref, {
      enabled: false,
      updatedAt: serverTimestamp(),
    }, { merge: true }));
    await batch.commit();
  }
  for (let start = 0; start < snapshot.docs.length; start += 450) {
    const batch = writeBatch(db);
    snapshot.docs.slice(start, start + 450).forEach((item) => batch.delete(item.ref));
    await batch.commit();
  }
}
