import { describe, expect, it } from 'vitest';
import { examReadiness, examReadinessDetails, studyStreak } from './studyStats';

describe('study stats', () => {
  it('builds a streak only from consecutive active study days', () => {
    expect(studyStreak(
      [{ lastReviewed: '2026-12-10' }, { lastReviewed: '2026-12-09' }],
      [{ day: '2026-12-08' }],
      '2026-12-10',
    )).toBe(3);
  });

  it('reports the share of subject cards marked as known', () => {
    expect(examReadiness(
      { subjectId: 'math' },
      [{ subjectId: 'math', known: true, due: '2026-12-10' }, { subjectId: 'math', known: false }],
    )).toBe(50);
  });

  it('builds a subject-specific exam overview with weak cards, open tasks, and recent scores', () => {
    const overview = examReadinessDetails({
      exam: { subjectId: 'math' },
      cards: [
        { id: 'weak', subjectId: 'math', known: false, due: '2026-12-10' },
        { id: 'known', subjectId: 'math', known: true, due: '2026-12-20' },
        { id: 'other', subjectId: 'english', known: false },
      ],
      tasks: [
        { id: 'later', subjectId: 'math', completed: false, dueDate: '2026-12-20' },
        { id: 'done', subjectId: 'math', completed: true, dueDate: '2026-12-10' },
        { id: 'first', subjectId: 'math', completed: false, dueDate: '2026-12-12' },
      ],
      grades: [
        { value: 4, subjectId: 'math', date: '2026-12-01' },
        { value: 5, subjectId: 'math', date: '2026-12-09' },
        { value: 3, subjectId: 'math', date: '2026-12-06' },
        { value: 2, subjectId: 'math', date: '2026-12-03' },
        { value: 5, subjectId: 'english', date: '2026-12-10' },
      ],
      today: '2026-12-10',
    });

    expect(overview.readiness).toBe(50);
    expect(overview.weakCards.map((card) => card.id)).toEqual(['weak']);
    expect(overview.dueCards.map((card) => card.id)).toEqual(['weak']);
    expect(overview.openTasks.map((task) => task.id)).toEqual(['first', 'later']);
    expect(overview.recentGrades.map((grade) => grade.value)).toEqual([5, 3, 2]);
  });
});
