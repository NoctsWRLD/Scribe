import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { dueReminderItems, inReminderWindow, localDateTime } from './reminderLogic.js';

initializeApp();
const db = getFirestore();

const translations = {
  sl: { exam: 'Kmalu preverjanje', today: 'Rok je danes', tomorrow: 'Rok je jutri' },
  en: { exam: 'Exam coming up', today: 'Due today', tomorrow: 'Due tomorrow' },
  de: { exam: 'Prüfung steht bevor', today: 'Heute fällig', tomorrow: 'Morgen fällig' },
  it: { exam: 'Verifica in arrivo', today: 'Scade oggi', tomorrow: 'Scade domani' },
  hr: { exam: 'Provjera uskoro', today: 'Rok je danas', tomorrow: 'Rok je sutra' },
};

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function reminderCopy(item, locale) {
  const words = translations[locale] || translations.en;
  return {
    title: item.kind === 'exam' ? words.exam : item.date === item.today ? words.today : words.tomorrow,
    body: item.title,
  };
}

async function userItems(uid, warningDays, local) {
  const tomorrow = new Date(`${local.date}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowKey = tomorrow.toISOString().slice(0, 10);
  const examEnd = new Date(`${local.date}T12:00:00Z`);
  examEnd.setUTCDate(examEnd.getUTCDate() + warningDays);
  const examEndKey = examEnd.toISOString().slice(0, 10);
  const [tasks, exams] = await Promise.all([
    db.collection('tasks').where('uid', '==', uid).where('dueDate', '>=', local.date).where('dueDate', '<=', tomorrowKey).get(),
    db.collection('exams').where('uid', '==', uid).where('date', '>=', local.date).where('date', '<=', examEndKey).get(),
  ]);
  return {
    local,
    items: dueReminderItems({
      tasks: tasks.docs.map((item) => ({ id: item.id, ...item.data() })),
      exams: exams.docs.map((item) => ({ id: item.id, ...item.data() })),
      today: local.date,
      warningDays,
    }),
  };
}

async function claimReminder(ref) {
  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const claim = snapshot.data();
    if (claim?.status === 'sent' || (claim?.status === 'sending' && claim.leaseUntil > Date.now())) return false;
    transaction.set(ref, {
      status: 'sending',
      leaseUntil: Date.now() + 10 * 60 * 1000,
      createdAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
}

async function removeOldClaims() {
  const cutoff = Timestamp.fromDate(new Date(Date.now() - 35 * 24 * 60 * 60 * 1000));
  const old = await db.collection('reminderClaims').where('createdAt', '<', cutoff).limit(250).get();
  if (old.empty) return;
  const batch = db.batch();
  old.docs.forEach((claim) => batch.delete(claim.ref));
  await batch.commit();
}

export const sendDeadlineReminders = onSchedule(
  { schedule: 'every 15 minutes', timeZone: 'UTC', maxInstances: 1, timeoutSeconds: 240 },
  async () => {
    const tokens = await db.collection('pushTokens').where('enabled', '==', true).get();
    const cache = new Map();
    const now = new Date();
    for (const tokenDoc of tokens.docs) {
      const tokenData = tokenDoc.data();
      if (!tokenData.uid || !tokenData.token) continue;

      let local;
      try {
        local = localDateTime(now, tokenData.timezone || 'UTC');
      } catch {
        local = localDateTime(now, 'UTC');
      }
      if (!inReminderWindow(local)) continue;

      const cacheKey = `${tokenData.uid}:${tokenData.timezone}:${tokenData.warningDays}`;
      if (!cache.has(cacheKey)) {
        cache.set(cacheKey, userItems(tokenData.uid, tokenData.warningDays, local));
      }
      let schedule;
      try {
        schedule = await cache.get(cacheKey);
      } catch (error) {
        console.error('Could not load a user reminder schedule:', tokenData.uid, error);
        continue;
      }
      for (const event of schedule.items) {
        const claimRef = db.collection('reminderClaims').doc(hash(`${tokenDoc.id}:${event.id}`));
        if (!(await claimReminder(claimRef))) continue;
        const copy = reminderCopy({ ...event, today: schedule.local.date }, tokenData.locale);
        try {
          await getMessaging().send({
            token: tokenData.token,
            notification: copy,
            data: { path: event.path, tag: event.id },
            webpush: { notification: { tag: event.id, icon: '/scribe-icon.png' } },
          });
          await claimRef.update({ status: 'sent', leaseUntil: 0, sentAt: FieldValue.serverTimestamp() });
        } catch (error) {
          await claimRef.delete();
          if (['messaging/invalid-registration-token', 'messaging/registration-token-not-registered'].includes(error?.code)) {
            await tokenDoc.ref.delete();
          } else {
            console.error('Could not send a deadline reminder:', tokenDoc.id, event.id, error);
          }
        }
      }
    }
      if (now.getUTCHours() === 0 && now.getUTCMinutes() < 15) await removeOldClaims();
  },
);
