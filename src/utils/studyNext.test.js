import { describe, expect, it } from 'vitest';
import { studyNext } from './studyNext';

const today = '2026-12-03';

describe('studyNext', () => {
  it('puts late homework first, then a close test, then cards', () => {
    const result = studyNext({
      today,
      tasks: [
        { id: 'later', dueDate: '2026-12-08', completed: false },
        { id: 'late', dueDate: '2026-12-01', completed: false },
        { id: 'done', dueDate: '2026-12-02', completed: true },
      ],
      exams: [{ id: 'far', date: '2026-12-15' }, { id: 'near', date: '2026-12-05' }, { id: 'old', date: '2026-11-01' }],
      cards: [{ id: 'c1' }, { id: 'c2', due: '2026-12-10' }],
      limit: 10,
    });
    expect(result.map((item) => item.task?.id || item.exam?.id || `cards:${item.count}`)).toEqual(['late', 'near', 'cards:1', 'far', 'later']);
  });

  it('is empty when nothing is pending', () => {
    expect(studyNext({ today, tasks: [], exams: [], cards: [] })).toEqual([]);
  });
});
