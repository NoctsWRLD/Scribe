import { describe, expect, it } from 'vitest';
import { parsePlan, planContext } from './studyPlan';

const today = '2026-12-03';

describe('parsePlan', () => {
  it('keeps valid days in the window and cleans items', () => {
    const reply = `Plan:
[{"date":"2026-12-04","items":[{"subject":"Biologija","kind":"cards","minutes":"300","text":"Ponovi kartice"},{"subject":"","kind":"quiz","minutes":10,"text":"x"}]},
 {"date":"2026-12-03","items":[{"subject":"Matematika","kind":"dance","minutes":2,"text":"Vaje"}]},
 {"date":"2026-12-03","items":[{"subject":"Dup","kind":"cards","minutes":10,"text":"dup"}]},
 {"date":"2026-12-20","items":[{"subject":"Too late","kind":"cards","minutes":10,"text":"x"}]},
 {"date":"2026-12-05","items":[]}]`;
    expect(parsePlan(reply, today)).toEqual([
      { date: '2026-12-03', items: [{ subject: 'Matematika', kind: 'review', minutes: 5, text: 'Vaje', done: false }] },
      { date: '2026-12-04', items: [{ subject: 'Biologija', kind: 'cards', minutes: 120, text: 'Ponovi kartice', done: false }] },
    ]);
    expect(parsePlan('no plan', today)).toEqual([]);
    const garbled = parsePlan('[{"date":"2026-12-03","items":[{"subject":"M","kind":"review","minutes":10,"text":"Ponovi račun率は in enačbe"}]}]', today);
    expect(garbled[0].items[0].text).toBe('Ponovi račun in enačbe');
  });
});

describe('planContext', () => {
  it('summarises tests, cards, grades and lessons per subject', () => {
    const text = planContext({
      today,
      subjects: [{ id: 's1', name: 'Biologija' }],
      exams: [{ subjectId: 's1', title: 'Test', date: '2026-12-05' }],
      tasks: [{ subjectId: 's1', title: 'DN', dueDate: '2026-12-04', completed: false }],
      cards: [{ subjectId: 's1', known: true, due: '2026-12-10' }, { subjectId: 's1', known: false }],
      grades: [{ subjectId: 's1', value: 4 }],
      quizAttempts: [{ subjectId: 's1', score: 4, total: 8, missed: [{ question: 'What is ATP?' }] }],
      timetable: { cells: { '4-2': 's1' } },
    });
    expect(text).toContain('Today is 2026-12-03 (Thursday).');
    expect(text).toContain('- Biologija: test "Test" on 2026-12-05; homework "DN" due 2026-12-04; 2 flashcards, 50% known, 1 due for review; 1 recent practice tests, 50% average, 1 missed concepts to revisit; grade average 4.00');
    expect(text).toContain('- 2026-12-04: Biologija');
  });
});
