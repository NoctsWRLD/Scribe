import { useEffect } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { useAuth } from '../contexts/AuthContext';
import { normalizePreferences } from '../utils/preferences';
import { useTasks } from './useFirestore';
import { useExams } from './useStudy';
import { useI18n } from '../i18n';
import { addDaysToDateKey, getSlovenianDateKey } from '../utils/dates';

const SENT_KEY = 'scribe.reminders.sent';

/** What is due today or tomorrow (tasks) and tests within the chosen warning window (2 days by default). */
export function dueSoon(tasks, exams, today, warningDays = 2) {
  const tomorrow = addDaysToDateKey(today, 1);
  const inTwoDays = addDaysToDateKey(today, warningDays);
  return [
    ...tasks.filter((task) => !task.completed && task.dueDate && task.dueDate >= today && task.dueDate <= tomorrow)
      .map((task) => ({ id: `task-${task.id}-${task.dueDate}`, kind: 'task', title: task.title, date: task.dueDate })),
    ...exams.filter((exam) => exam.date >= today && exam.date <= inTwoDays)
      .map((exam) => ({ id: `exam-${exam.id}-${exam.date}`, kind: 'exam', title: exam.title, date: exam.date })),
  ];
}

/**
 * Reminders before deadlines and tests, shown by the browser while Scribe is
 * open or installed and running. Each item is announced once.
 * shortcut: no server push — a closed app sends nothing; add FCM + a scheduled Cloud Function for that.
 */
export function useReminders() {
  const { reminders } = useSettings();
  const { tasks } = useTasks();
  const { exams } = useExams();
  const { t } = useI18n();
  const { userProfile } = useAuth();
  const warningDays = normalizePreferences(userProfile?.preferences).deadlineWarningDays;

  useEffect(() => {
    if (!reminders || typeof Notification === 'undefined' || Notification.permission !== 'granted') return undefined;

    async function check() {
      const today = getSlovenianDateKey();
      let sent = {};
      try { sent = JSON.parse(localStorage.getItem(SENT_KEY) || '{}'); } catch { /* start fresh */ }
      const fresh = dueSoon(tasks, exams, today, warningDays).filter((item) => !sent[item.id]);
      if (!fresh.length) return;
      const registration = await navigator.serviceWorker?.getRegistration?.();
      for (const item of fresh) {
        const title = item.kind === 'exam' ? t('Kmalu preverjanje') : item.date === today ? t('Rok je danes') : t('Rok je jutri');
        const options = { body: item.title, icon: `${import.meta.env.BASE_URL}scribe-icon.png`, tag: item.id, data: { path: item.kind === 'exam' ? 'exams' : 'tasks' } };
        if (registration) await registration.showNotification(title, options);
        else new Notification(title, options);
        sent[item.id] = today;
      }
      // Forget items whose day has passed, so the list does not grow forever.
      for (const [id, day] of Object.entries(sent)) if (day < addDaysToDateKey(today, -3)) delete sent[id];
      try { localStorage.setItem(SENT_KEY, JSON.stringify(sent)); } catch { /* shown anyway */ }
    }

    check();
    const timer = window.setInterval(check, 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [reminders, tasks, exams, t, warningDays]);
}
