import { normalizeTime } from './preferences';

/**
 * The weekly school timetable: how many lessons a day, when the first one
 * starts, how long lessons and breaks are, and which subject sits in each
 * cell. A cell key is "day-lesson", day 0 = Monday, lesson 1 = first lesson.
 */
export const DEFAULT_TIMETABLE = {
  lessons: 7,
  startTime: '08:00',
  lessonMinutes: 45,
  breakMinutes: 5,
  days: 5,
  cells: {},
};

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export function normalizeTimetable(value) {
  const source = value && typeof value === 'object' ? value : {};
  const lessons = clamp(source.lessons, 1, 12, DEFAULT_TIMETABLE.lessons);
  const days = [5, 6, 7].includes(source.days) ? source.days : DEFAULT_TIMETABLE.days;
  const cells = {};
  for (const [key, subjectId] of Object.entries(source.cells || {})) {
    const match = key.match(/^(\d)-(\d{1,2})$/);
    if (!match || typeof subjectId !== 'string' || !subjectId) continue;
    if (Number(match[1]) < days && Number(match[2]) >= 1 && Number(match[2]) <= lessons) cells[key] = subjectId;
  }
  return {
    lessons,
    startTime: normalizeTime(source.startTime) || DEFAULT_TIMETABLE.startTime,
    lessonMinutes: clamp(source.lessonMinutes, 20, 120, DEFAULT_TIMETABLE.lessonMinutes),
    breakMinutes: clamp(source.breakMinutes, 0, 60, DEFAULT_TIMETABLE.breakMinutes),
    days,
    cells,
  };
}

function toClock(minutes) {
  const wrapped = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
}

/** Start and end of every lesson, as "HH:MM". */
export function lessonTimes(timetable) {
  const [hours, minutes] = timetable.startTime.split(':').map(Number);
  const first = hours * 60 + minutes;
  return Array.from({ length: timetable.lessons }, (_, index) => {
    const start = first + index * (timetable.lessonMinutes + timetable.breakMinutes);
    return { start: toClock(start), end: toClock(start + timetable.lessonMinutes) };
  });
}
