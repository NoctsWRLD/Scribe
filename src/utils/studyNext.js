import { addDaysToDateKey, daysBetweenDateKeys } from './dates';
import { dueCards } from './review';

/**
 * "What should I study now?": up to three things, most urgent first.
 * Homework due by tomorrow, then a test within three days, then cards due
 * for review, then a test within two weeks, then homework due this week.
 */
export function studyNext({ tasks, exams, cards, today, limit = 3 }) {
  const open = tasks
    .filter((task) => !task.completed && task.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcoming = exams
    .filter((exam) => exam.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const tomorrow = addDaysToDateKey(today, 1);
  const examWithin = (days) => (exam) => daysBetweenDateKeys(exam.date, today) <= days;
  const due = dueCards(cards, today).length;

  const list = [
    ...open.filter((task) => task.dueDate <= tomorrow).map((task) => ({ kind: 'task', task })),
    ...upcoming.filter(examWithin(3)).map((exam) => ({ kind: 'exam', exam })),
    ...(due ? [{ kind: 'cards', count: due }] : []),
    ...upcoming.filter((exam) => !examWithin(3)(exam) && examWithin(14)(exam)).map((exam) => ({ kind: 'exam', exam })),
    ...open.filter((task) => task.dueDate > tomorrow && task.dueDate <= addDaysToDateKey(today, 7)).map((task) => ({ kind: 'task', task })),
  ];
  return list.slice(0, limit);
}
