import { describe, expect, it } from 'vitest';
import { duelPoints, ranking } from './duel';

describe('duel', () => {
  it('scores right answers by speed, never above 200', () => {
    expect(duelPoints(false, 20000)).toBe(0);
    expect(duelPoints(true, 20000)).toBe(200);
    expect(duelPoints(true, 10000)).toBe(150);
    expect(duelPoints(true, -5)).toBe(100);
    expect(duelPoints(true, 99999)).toBe(200);
  });

  it('ranks by score, then progress', () => {
    const players = { a: { name: 'Ana', score: 300, answered: 3 }, b: { name: 'Bor', score: 300, answered: 4 }, c: { name: 'Cene', score: 500, answered: 3 } };
    expect(ranking(players).map((player) => player.uid)).toEqual(['c', 'b', 'a']);
  });
});
