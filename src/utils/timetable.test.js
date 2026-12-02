import { describe, expect, it } from 'vitest';
import { DEFAULT_TIMETABLE, lessonTimes, normalizeTimetable } from './timetable';

describe('timetable', () => {
  it('fills defaults and drops cells outside the grid', () => {
    const value = normalizeTimetable({ lessons: 3, days: 5, cells: { '0-1': 'math', '5-1': 'x', '0-4': 'y', bad: 'z', '1-2': '' } });
    expect(value.cells).toEqual({ '0-1': 'math' });
    expect(normalizeTimetable(null)).toEqual(DEFAULT_TIMETABLE);
    expect(normalizeTimetable({ lessons: 99, days: 4 }).lessons).toBe(12);
    expect(normalizeTimetable({ days: 4 }).days).toBe(5);
  });

  it('computes lesson times from start, length and break', () => {
    const times = lessonTimes(normalizeTimetable({ lessons: 3, startTime: '07:30', lessonMinutes: 45, breakMinutes: 10 }));
    expect(times).toEqual([
      { start: '07:30', end: '08:15' },
      { start: '08:25', end: '09:10' },
      { start: '09:20', end: '10:05' },
    ]);
  });
});
