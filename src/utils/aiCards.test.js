import { describe, expect, it } from 'vitest';
import { hintPrompt, MAX_AI_CARDS, parseCards, parseQuiz } from './aiCards';

describe('hintPrompt', () => {
  it('asks for a short clue without giving away the answer', () => {
    const prompt = hintPrompt('English');
    expect(prompt).toContain('Write in English');
    expect(prompt).toContain('without stating it');
    expect(prompt).toContain('exactly one short clue');
  });
});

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

describe('jsonArray', () => {
  it('repairs LaTeX backslashes', () => {
    expect(parseQuiz('[{"q":"\\sqrt{4} = ?","options":["2","4"],"answer":0}]')[0].question).toBe('\\sqrt{4} = ?');
  });
});
