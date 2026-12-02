import { describe, expect, it } from 'vitest';
import { dueSoon } from './useReminders';

describe('dueSoon', () => {
  it('picks open tasks due today or tomorrow and tests within two days', () => {
    const tasks = [
      { id: 'a', title: 'A', dueDate: '2026-12-02', completed: false },
      { id: 'b', title: 'B', dueDate: '2026-12-03', completed: true },
      { id: 'c', title: 'C', dueDate: '2026-12-04', completed: false },
      { id: 'd', title: 'D', dueDate: '', completed: false },
    ];
    const exams = [{ id: 'x', title: 'X', date: '2026-12-04' }, { id: 'y', title: 'Y', date: '2026-12-01' }];
    expect(dueSoon(tasks, exams, '2026-12-02').map((item) => item.id)).toEqual(['task-a-2026-12-02', 'exam-x-2026-12-04']);
  });
});
