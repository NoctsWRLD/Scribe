import { describe, expect, it } from 'vitest';
import { MAX_AI_CARDS, parseCards } from './aiCards';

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
});
