import { describe, expect, it } from 'vitest';
import { adaptiveQuizDifficulty, cardsPrompt, MAX_AI_CARDS, parseCards, parseQuiz, quizPrompt, validateGeneratedCards } from './aiCards';

describe('parseCards', () => {
  it('reads a JSON array wrapped in prose and code fences', () => {
    const reply = 'Tukaj so kartice:\n```json\n[{"q":"Kaj je ATP?","a":"Molekula energije."},{"question":"Kje poteka dihanje?","answer":"V mitohondrijih."}]\n```';
    expect(parseCards(reply)).toEqual([
      { front: 'Kaj je ATP?', back: 'Molekula energije.' },
      { front: 'Kje poteka dihanje?', back: 'V mitohondrijih.' },
    ]);
  });

  it('drops half cards, caps the count and survives garbage', () => {
    const many = JSON.stringify(Array.from({ length: 30 }, (_, i) => ({ q: `V${i}`, a: `O${i}` })));
    expect(parseCards(many)).toHaveLength(MAX_AI_CARDS);
    expect(parseCards('[{"q":"brez odgovora"}]')).toEqual([]);
    expect(parseCards('ni json [ { ')).toEqual([]);
    expect(parseCards(undefined)).toEqual([]);
  });

  it('preserves source-grounding and card type metadata', () => {
    expect(parseCards('[{"q":"Kaj je ATP?","a":"Energijska molekula.","kind":"definition","source":"ATP je energijska molekula.","difficulty":"medium"}]')).toEqual([
      { front: 'Kaj je ATP?', back: 'Energijska molekula.', kind: 'definition', source: 'ATP je energijska molekula.', difficulty: 'medium' },
    ]);
  });
});

describe('parseQuiz', () => {
  it('keeps only well-formed questions', () => {
    const reply = 'Here:\n```json\n[{"q":"2+2?","options":["3","4"],"answer":1,"why":"Basic."},{"q":"Bad","options":["a"],"answer":0},{"q":"Out","options":["a","b"],"answer":5}]\n```';
    expect(parseQuiz(reply)).toEqual([{ question: '2+2?', options: ['3', '4'], answer: 1, why: 'Basic.' }]);
    expect(parseQuiz('no json')).toEqual([]);
  });
});

describe('adaptive quiz practice', () => {
  it('uses recent accuracy to choose a level and targets recent mistakes', () => {
    expect(adaptiveQuizDifficulty([], 'biology')).toBe('balanced');
    expect(adaptiveQuizDifficulty([
      { subjectId: 'biology', score: 2, total: 8 },
      { subjectId: 'biology', score: 4, total: 8 },
      { subjectId: 'math', score: 0, total: 8 },
    ], 'biology')).toBe('guided');
    expect(adaptiveQuizDifficulty([
      { subjectId: 'biology', score: 8, total: 8 },
    ], 'biology')).toBe('challenging');
    expect(quizPrompt('English', 'guided', ['What is photosynthesis?']))
      .toContain('Give extra attention to these concepts from recent mistakes');
  });
});

describe('jsonArray', () => {
  it('repairs LaTeX backslashes', () => {
    expect(parseQuiz('[{"q":"\\sqrt{4} = ?","options":["2","4"],"answer":0}]')[0].question).toBe('\\sqrt{4} = ?');
  });

  describe('validateGeneratedCards', () => {
    it('requires an exact source passage and removes repeated questions', () => {
      const source = 'Mitochondria produce energy for the cell.';
      const result = validateGeneratedCards([
        { front: 'What do mitochondria do?', back: 'Produce energy.', source: 'Mitochondria produce energy for the cell.' },
        { front: 'What do mitochondria do?', back: 'They produce energy.', source: 'Mitochondria produce energy for the cell.' },
        { front: 'What is produced by mitochondria?', back: 'Produce energy.', source: 'Mitochondria produce energy for the cell.' },
        { front: 'What is a nucleus?', back: 'Stores DNA.', source: 'Stores DNA.' },
      ], source);

      expect(result.cards).toHaveLength(1);
      expect(result.duplicates).toBe(2);
      expect(result.unsupported).toBe(1);
    });

    describe('cardsPrompt', () => {
      it('can request one card per source section', () => {
        expect(cardsPrompt('English', { count: 1 })).toContain('Make exactly 1 cards.');
      });
    });

    it('allows citations whose whitespace differs from the note', () => {
      expect(validateGeneratedCards([
        { front: 'Q', back: 'A', source: 'Mitochondria produce\nenergy for the cell.' },
      ], 'Mitochondria produce energy for the cell.').cards).toHaveLength(1);
    });
  });
});
