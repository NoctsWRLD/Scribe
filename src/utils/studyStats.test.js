import { describe, expect, it } from 'vitest';
import { examReadiness, studyStreak } from './studyStats';

describe('study stats', () => {
  it('builds a streak only from consecutive active study days', () => {
    expect(studyStreak(
      [{ lastReviewed: '2026-12-10' }, { lastReviewed: '2026-12-09' }],
      [{ day: '2026-12-08' }],
      '2026-12-10',
    )).toBe(3);
  });

  it('returns exam readiness from known cards', () => {
    expect(examReadiness(
      { subjectId: 'math' },
      [{ subjectId: 'math', known: true, due: '2026-12-10' }, { subjectId: 'math', known: false }],
      '2026-12-10',
    )).toBe(65);
  });
});
