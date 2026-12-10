import { describe, expect, it } from 'vitest';
import { dueReminderItems, inReminderWindow, localDateTime } from '../../functions/reminderLogic.js';

describe('server reminders', () => {
  it('uses the device timezone and sends during the morning window', () => {
    const local = localDateTime(new Date('2026-03-19T07:05:00Z'), 'Europe/Ljubljana');
    expect(local).toEqual({ date: '2026-03-19', hour: 8, minute: 5 });
    expect(inReminderWindow(local)).toBe(true);
    expect(inReminderWindow({ ...local, hour: 10 })).toBe(false);
  });

  it('selects only upcoming tasks and exams inside the warning window', () => {
    expect(dueReminderItems({
      today: '2026-03-19',
      warningDays: 3,
      tasks: [
        { id: 'today', title: 'Today', dueDate: '2026-03-19' },
        { id: 'tomorrow', title: 'Tomorrow', dueDate: '2026-03-20' },
        { id: 'late', title: 'Late', dueDate: '2026-03-18' },
        { id: 'done', title: 'Done', dueDate: '2026-03-19', completed: true },
      ],
      exams: [
        { id: 'soon', title: 'Soon', date: '2026-03-22' },
        { id: 'later', title: 'Later', date: '2026-03-23' },
      ],
    })).toEqual([
      { id: 'task-today-2026-03-19', kind: 'task', title: 'Today', date: '2026-03-19', path: 'tasks' },
      { id: 'task-tomorrow-2026-03-20', kind: 'task', title: 'Tomorrow', date: '2026-03-20', path: 'tasks' },
      { id: 'exam-soon-2026-03-22', kind: 'exam', title: 'Soon', date: '2026-03-22', path: 'exams' },
    ]);
  });
});
