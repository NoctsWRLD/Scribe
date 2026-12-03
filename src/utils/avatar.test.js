import { describe, expect, it } from 'vitest';
import { cropSquare } from './avatar';

describe('cropSquare', () => {
  it('takes the centred square by default', () => {
    expect(cropSquare(200, 100)).toEqual([50, 0, 100]);
  });

  it('zooms in and slides to the edges', () => {
    expect(cropSquare(200, 100, { zoom: 2, x: 0, y: 1 })).toEqual([0, 50, 50]);
    expect(cropSquare(200, 100, { zoom: 2, x: 1, y: 0 })).toEqual([150, 0, 50]);
  });
});
