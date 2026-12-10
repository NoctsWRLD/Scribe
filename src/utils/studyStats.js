import { addDaysToDateKey, getSlovenianDateKey } from './dates';

export function examReadiness(exam, cards, today) {
  if (!exam) return null;
  const subjectCards = cards.filter((card) => card.subjectId === exam.subjectId);
  if (!subjectCards.length) return null;
  const known = subjectCards.filter((card) => card.known).length;
  const due = subjectCards.filter((card) => !card.due || card.due <= today).length;
  return Math.max(0, Math.min(100, Math.round((known / subjectCards.length) * 70 + (due / subjectCards.length) * 30)));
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
