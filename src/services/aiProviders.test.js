import { describe, expect, it } from 'vitest';
import { partLimits, validBaseUrl } from './aiProviders';

describe('own API key', () => {
  it('only sends a key over https or to this computer', () => {
    expect(validBaseUrl('https://api.openai.com/v1')).toBe(true);
    expect(validBaseUrl('http://localhost:11434/v1')).toBe(true);
    expect(validBaseUrl('http://api.example.com/v1')).toBe(false);
    expect(validBaseUrl('javascript:alert(1)')).toBe(false);
    expect(validBaseUrl('not a url')).toBe(false);
  });

  it('gives the cloud whole chapters and the device small pieces', () => {
    expect(partLimits('gemini').partSize).toBeGreaterThan(partLimits('Qwen3-0.6B-q4f16_1-MLC').partSize);
    expect(partLimits('Qwen3-0.6B-q4f16_1-MLC').maxParts * 2500).toBeGreaterThanOrEqual(60000);
  });
});
