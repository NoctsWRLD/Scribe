import { describe, expect, it } from 'vitest';
import { checkAnswer, dueCards, isDue, nextReview } from './review';

describe('review schedule', () => {
  it('moves a known card further out each time', () => {
    expect(nextReview({}, true, '2026-12-03')).toEqual({ known: true, box: 1, due: '2026-12-04', lastReviewed: '2026-12-03' });
    expect(nextReview({ box: 1 }, true, '2026-12-03')).toEqual({ known: true, box: 2, due: '2026-12-06', lastReviewed: '2026-12-03' });
    expect(nextReview({ box: 6 }, true, '2026-12-03').box).toBe(6);
  });

  it('sends a missed card back to tomorrow', () => {
    expect(nextReview({ box: 4 }, false, '2026-12-31')).toEqual({ known: false, box: 0, due: '2027-01-01', lastReviewed: '2026-12-31' });
  });

  it('supports four review ratings without changing the retry schedule', () => {
    expect(nextReview({ box: 2 }, 'again', '2026-12-03').due).toBe('2026-12-04');
    expect(nextReview({ box: 0 }, 'easy', '2026-12-03').due).toBe('2026-12-06');
  });

  it('treats cards without a date as due', () => {
    expect(isDue({}, '2026-12-03')).toBe(true);
    expect(isDue({ due: '2026-12-04' }, '2026-12-03')).toBe(false);
    expect(dueCards([{ id: 'a', due: '2026-12-02' }, { id: 'b' }, { id: 'c', due: '2026-12-09' }], '2026-12-03').map((c) => c.id)).toEqual(['b', 'a']);
  });
});

describe('checkAnswer', () => {
  it('forgives case, accents, punctuation and small typos', () => {
    expect(checkAnswer('fotosinteza', 'Fotosinteza.')).toBe(true);
    expect(checkAnswer('crka', 'črka')).toBe(true);
    expect(checkAnswer('mitohondrij', 'mitohondrij')).toBe(true);
    expect(checkAnswer('mitohondriji', 'mitohondrij')).toBe(true);
  });

  it('rejects wrong or empty answers and leaves long ones to the student', () => {
    expect(checkAnswer('jedro', 'mitohondrij')).toBe(false);
    expect(checkAnswer('  ', 'mitohondrij')).toBe(false);
    expect(checkAnswer('x', 'a'.repeat(80))).toBe(null);
  });
});
