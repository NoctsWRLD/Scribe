import { describe, expect, it } from 'vitest';
import { chunkText, stripThinking } from '../services/localModel';

describe('chunkText', () => {
  it('keeps every character and respects the size', () => {
    const text = ['a'.repeat(30), 'b'.repeat(30), 'c'.repeat(95)].join('\n\n');
    const chunks = chunkText(text, 50);
    expect(chunks.every((chunk) => chunk.length <= 50)).toBe(true);
    expect(chunks.join('')).toBe(text);
  });

  it('preserves repeated blank lines and hard-splits paragraphs when needed', () => {
    const text = `first\n\n\nsecond\n\n${'x'.repeat(40)}`;
    const chunks = chunkText(text, 12);
    expect(chunks.join('')).toBe(text);
    expect(chunks.every((chunk) => chunk.length <= 12)).toBe(true);
  });

  it('does not split a Unicode surrogate pair', () => {
    const text = `${'a'.repeat(4)}😀tail`;
    const chunks = chunkText(text, 5);
    expect(chunks.join('')).toBe(text);
    expect(chunks[0]).toBe('aaaa');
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

describe('modelsFor', () => {
  it('offers only builds this GPU can run', async () => {
    const { modelsFor } = await import('../services/localModel');
    expect(modelsFor(true).map((model) => model.name)).toEqual(['Gemma 3 1B', 'Qwen 3 0.6B', 'Qwen 3 1.7B']);
    const f32 = modelsFor(false);
    expect(f32.map((model) => model.name)).toEqual(['Qwen 3 0.6B', 'Qwen 3 1.7B']);
    expect(f32[0].memoryMB).toBe(1925);
  });
});
