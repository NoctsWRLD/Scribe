import { jsonArray } from './aiCards';
import { average } from './grades';
import { addDaysToDateKey, getDateKeyDayOfWeek } from './dates';
import { isDue } from './review';

export const PLAN_DAYS = 7;
export const PLAN_MINUTES = [20, 40, 60, 90];
export const PLAN_KINDS = ['cards', 'quiz', 'notes', 'task', 'review'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Everything the AI needs to plan the week, as plain lines: per subject the
 * tests, readiness, open homework, cards due and grade average, then which
 * lessons fall on which day. Only titles and numbers, no note text.
 */
export function planContext({ today, subjects, exams, tasks, cards, grades, quizAttempts = [], timetable, leftover = [] }) {
  const lines = [`Today is ${today} (${WEEKDAYS[getDateKeyDayOfWeek(today)]}).`, '', 'Subjects:'];
  const last = addDaysToDateKey(today, 13);
  for (const subject of subjects) {
    const subjectCards = cards.filter((card) => card.subjectId === subject.id);
    const known = subjectCards.filter((card) => card.known).length;
    const due = subjectCards.filter((card) => isDue(card, today)).length;
    const mean = average(grades.filter((grade) => grade.subjectId === subject.id).map((grade) => grade.value));
    const recentQuizzes = quizAttempts
      .filter((attempt) => attempt.subjectId === subject.id && attempt.total > 0)
      .slice(0, 5);
    const quizAccuracy = recentQuizzes.length
      ? Math.round((recentQuizzes.reduce((sum, attempt) => sum + attempt.score / attempt.total, 0) / recentQuizzes.length) * 100)
      : null;
    const quizMisses = recentQuizzes.reduce((sum, attempt) => sum + (attempt.missed?.length || 0), 0);
    const facts = [
      ...exams.filter((exam) => exam.subjectId === subject.id && exam.date >= today && exam.date <= last)
        .map((exam) => `test "${exam.title}" on ${exam.date}`),
      ...tasks.filter((task) => task.subjectId === subject.id && !task.completed && task.dueDate && task.dueDate <= last)
        .map((task) => `homework "${task.title}" due ${task.dueDate}`),
      subjectCards.length ? `${subjectCards.length} flashcards, ${Math.round((known / subjectCards.length) * 100)}% known, ${due} due for review` : 'no flashcards',
      recentQuizzes.length ? `${recentQuizzes.length} recent practice tests, ${quizAccuracy}% average, ${quizMisses} missed concepts to revisit` : null,
      mean === null ? null : `grade average ${mean.toFixed(2)} (1 worst, 5 best)`,
    ].filter(Boolean);
    lines.push(`- ${subject.name}: ${facts.join('; ')}`);
  }
  if (timetable?.cells && Object.keys(timetable.cells).length) {
    lines.push('', 'School lessons in the coming days:');
    for (let offset = 0; offset < PLAN_DAYS; offset += 1) {
      const date = addDaysToDateKey(today, offset);
      const index = (getDateKeyDayOfWeek(date) + 6) % 7;
      const names = Object.entries(timetable.cells)
        .filter(([key]) => key.startsWith(`${index}-`))
        .sort(([a], [b]) => Number(a.split('-')[1]) - Number(b.split('-')[1]))
        .map(([, id]) => subjects.find((subject) => subject.id === id)?.name)
        .filter(Boolean);
      if (names.length) lines.push(`- ${date}: ${[...new Set(names)].join(', ')}`);
    }
  }
  if (leftover.length) {
    lines.push('', 'Not done from the previous plan (fit these in again):', ...leftover.map((item) => `- ${item.subject}: ${item.text}`));
  }
  return lines.join('\n');
}

export function planPrompt(language, minutesPerDay) {
  return `You plan a school student's revision for the next ${PLAN_DAYS} days, starting today. Write the "text" fields in ${language}.
Return ONLY a JSON array, no other text, one entry per day, like [{"date":"YYYY-MM-DD","items":[{"subject":"exact subject name","kind":"cards","minutes":15,"text":"short concrete task"}]}].
Rules: at most ${minutesPerDay} minutes per day in total; 1 to 4 items per day; minutes 5 to 60 each; "kind" is one of ${PLAN_KINDS.join(', ')} (cards = review flashcards, quiz = practice test, notes = read or make notes, task = one of the listed homework items only, review = go over a topic). Use "cards" only for subjects that have flashcards.
Priorities: tests coming soon and subjects with low readiness, low recent quiz accuracy, missed concepts or low grades get the most time; revisit missed quiz concepts and start a test's revision several days before it; plan homework before its due date; review flashcards that are due; lighter days before many lessons. Use only the subject names given. Weekends may have a bit more. Every "text" is one specific action under 90 characters, no greetings.`;
}

/** Keep only well-formed days inside the plan window and well-formed items; everything starts not done. */
export function parsePlan(reply, today) {
  const last = addDaysToDateKey(today, PLAN_DAYS - 1);
  const seen = new Set();
  return jsonArray(reply)
    .filter((day) => typeof day?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day.date) && day.date >= today && day.date <= last)
    .filter((day) => !seen.has(day.date) && seen.add(day.date))
    .map((day) => ({
      date: day.date,
      items: (Array.isArray(day.items) ? day.items : [])
        .map((item) => ({
          subject: String(item?.subject ?? '').trim().slice(0, 80),
          kind: PLAN_KINDS.includes(item?.kind) ? item.kind : 'review',
          minutes: Math.min(120, Math.max(5, Math.round(Number(item?.minutes) || 15))),
          // Small models sometimes slip in stray CJK tokens mid-word; no plan here needs them.
          text: String(item?.text ?? '').replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu, '').replace(/\s{2,}/g, ' ').trim().slice(0, 200),
          done: false,
        }))
        .filter((item) => item.subject && item.text)
        .slice(0, 6),
    }))
    .filter((day) => day.items.length)
    .sort((a, b) => a.date.localeCompare(b.date));
}
