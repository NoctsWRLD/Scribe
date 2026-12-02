import { describe, expect, it } from 'vitest';
import { chunkText, stripThinking } from '../services/localModel';

describe('chunkText', () => {
  it('keeps every character and respects the size', () => {
    const text = ['a'.repeat(30), 'b'.repeat(30), 'c'.repeat(95)].join('\n\n');
    const chunks = chunkText(text, 50);
    expect(chunks.every((chunk) => chunk.length <= 50)).toBe(true);
    expect(chunks.join('').replace(/\n/g, '')).toBe(text.replace(/\n/g, ''));
  });

  it('returns one chunk for short text and none for empty text', () => {
    expect(chunkText('hello', 50)).toEqual(['hello']);
    expect(chunkText('', 50)).toEqual([]);
  });
});

describe('stripThinking', () => {
  it('removes a finished or unfinished think block', () => {
    expect(stripThinking('<think>hmm</think>Answer')).toBe('Answer');
    expect(stripThinking('<think>still going')).toBe('');
  });
});
