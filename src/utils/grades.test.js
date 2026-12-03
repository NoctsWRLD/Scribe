import { describe, expect, it } from 'vitest';
import { average, neededGrade } from './grades';

describe('grades', () => {
  it('averages', () => {
    expect(average([])).toBe(null);
    expect(average([4, 5])).toBe(4.5);
  });

  it('finds the grade needed for a target', () => {
    expect(neededGrade([4, 4], 5)).toBe(null);
    expect(neededGrade([5, 4], 5)).toBe(5);
    expect(neededGrade([3, 4], 4)).toBe(4);
    expect(neededGrade([5, 5], 4)).toBe(1);
    expect(neededGrade([], 4)).toBe(4);
  });
});
