import { describe, expect, it } from 'vitest';
import { validatePassword } from './password';
import { safeAvatarUrl } from './safeUrl';

describe('password rules', () => {
  it('needs 8 characters, a lower-case and a capital letter and a digit', () => {
    expect(validatePassword('Kratko1').ok).toBe(false);
    expect(validatePassword('vsemalecrke1').reason).toBe('upper');
    expect(validatePassword('VSEVELIKE1').reason).toBe('lower');
    expect(validatePassword('BrezStevilk').reason).toBe('digit');
    expect(validatePassword('Šolar2026').ok).toBe(true);
  });
});

describe('safeAvatarUrl', () => {
  it('accepts https and small JPEG data URLs only', () => {
    expect(safeAvatarUrl('data:image/jpeg;base64,AAAA')).toBe('data:image/jpeg;base64,AAAA');
    expect(safeAvatarUrl('data:image/svg+xml;base64,AAAA')).toBeNull();
    expect(safeAvatarUrl('javascript:alert(1)')).toBeNull();
    expect(safeAvatarUrl(`data:image/jpeg;base64,${'A'.repeat(50000)}`)).toBeNull();
    expect(safeAvatarUrl('https://example.com/a.png')).toBe('https://example.com/a.png');
  });
});
