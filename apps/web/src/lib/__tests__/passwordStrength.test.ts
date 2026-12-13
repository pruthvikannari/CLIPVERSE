import { describe, expect, it } from 'vitest';
import { evaluatePassword } from '../passwordStrength';

describe('evaluatePassword', () => {
  it('reports every rule as missing for an empty password', () => {
    const result = evaluatePassword('');
    expect(result.metCount).toBe(0);
    expect(result.score).toBe(0);
    expect(result.label).toBe('Weak');
    expect(result.isStrong).toBe(false);
    expect(result.missingText).toEqual([
      '8 or more characters',
      'a lowercase letter',
      'an uppercase letter',
      'a number',
      'a symbol',
    ]);
  });

  it('tracks the rules that are already satisfied', () => {
    const result = evaluatePassword('abcdefg');
    const met = Object.fromEntries(result.checks.map(check => [check.id, check.met]));
    expect(met).toEqual({
      length: false,
      lower: true,
      upper: false,
      digit: false,
      symbol: false,
    });
    expect(result.missingText).toContain('8 or more characters');
    expect(result.missingText).not.toContain('a lowercase letter');
  });

  it('accepts a password that meets all five rules', () => {
    const result = evaluatePassword('Clipverse1!');
    expect(result.isStrong).toBe(true);
    expect(result.metCount).toBe(5);
    expect(result.score).toBe(4);
    expect(result.label).toBe('Strong');
    expect(result.missingText).toEqual([]);
  });

  it('rates partial passwords as weak or medium', () => {
    expect(evaluatePassword('abcdefgh').label).toBe('Weak');
    expect(evaluatePassword('Abcdefgh').label).toBe('Medium');
    expect(evaluatePassword('Abcdefg1').label).toBe('Medium');
  });

  it('gives a long password one extra segment', () => {
    expect(evaluatePassword('Abcdefg1').score).toBe(3);
    expect(evaluatePassword('Abcdefghij12').score).toBe(4);
    expect(evaluatePassword('Abcdefghij12').isStrong).toBe(false);
  });
});
