import { addDaysToDateKey, getSlovenianDateKey } from './dates';
import { dueCards } from './review';

export function examReadiness(exam, cards) {
  if (!exam) return null;
  const subjectCards = cards.filter((card) => card.subjectId === exam.subjectId);
  if (!subjectCards.length) return null;
  const known = subjectCards.filter((card) => card.known).length;
  return Math.round((known / subjectCards.length) * 100);
}

export function examReadinessDetails({ exam, cards, tasks, grades, today }) {
  if (!exam) return null;
  const subjectCards = cards.filter((card) => card.subjectId === exam.subjectId);
  return {
    readiness: examReadiness(exam, cards),
    weakCards: subjectCards.filter((card) => !card.known),
    dueCards: dueCards(subjectCards, today),
    openTasks: tasks
      .filter((task) => task.subjectId === exam.subjectId && !task.completed)
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')),
    recentGrades: grades
      .filter((grade) => grade.subjectId === exam.subjectId)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 3),
  };
}

export function studyStreak(cards, focusSessions, today = getSlovenianDateKey()) {
  const activeDays = new Set([
    ...cards.map((card) => card.lastReviewed).filter(Boolean),
    ...focusSessions.map((session) => session.day).filter(Boolean),
  ]);
  let cursor = today;
  if (!activeDays.has(cursor)) cursor = addDaysToDateKey(cursor, -1);
  let streak = 0;
  while (activeDays.has(cursor)) {
    streak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }
  return streak;
}
