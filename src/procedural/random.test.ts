import { describe, expect, it } from 'vitest';
import { SeededRandom, shuffle } from './random';

describe('SeededRandom determinism', () => {
  it('produces the same sequence for the same seed', () => {
    const a = new SeededRandom(123);
    const b = new SeededRandom(123);
    const seqA = Array.from({ length: 20 }, () => a.next());
    const seqB = Array.from({ length: 20 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('produces different sequences for different seeds', () => {
    const a = new SeededRandom(1);
    const b = new SeededRandom(2);
    expect(a.next()).not.toBe(b.next());
  });

  it('keeps next() within [0, 1)', () => {
    const rng = new SeededRandom(99);
    for (let i = 0; i < 1000; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('SeededRandom bounds', () => {
  it('nextInt stays within inclusive range', () => {
    const rng = new SeededRandom(5);
    for (let i = 0; i < 1000; i++) {
      const value = rng.nextInt(3, 7);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(3);
      expect(value).toBeLessThanOrEqual(7);
    }
  });

  it('nextInt can hit both endpoints', () => {
    const rng = new SeededRandom(5);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      seen.add(rng.nextInt(0, 1));
    }
    expect(seen.has(0)).toBe(true);
    expect(seen.has(1)).toBe(true);
  });

  it('nextFloat stays within [min, max)', () => {
    const rng = new SeededRandom(5);
    for (let i = 0; i < 1000; i++) {
      const value = rng.nextFloat(-2.5, 2.5);
      expect(value).toBeGreaterThanOrEqual(-2.5);
      expect(value).toBeLessThan(2.5);
    }
  });

  it('throws when min > max', () => {
    const rng = new SeededRandom(1);
    expect(() => rng.nextInt(5, 2)).toThrow();
    expect(() => rng.nextFloat(5, 2)).toThrow();
  });
});

describe('shuffle', () => {
  it('returns a permutation of the input without mutating it', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const rng = new SeededRandom(42);
    const output = shuffle(input, rng);

    expect(output).toHaveLength(input.length);
    expect([...output].sort((a, b) => a - b)).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('is deterministic for the same seed', () => {
    const input = Array.from({ length: 10 }, (_, i) => i);
    const first = shuffle(input, new SeededRandom(7));
    const second = shuffle(input, new SeededRandom(7));
    expect(first).toEqual(second);
  });

  it('actually changes the order for a non-trivial list', () => {
    const input = Array.from({ length: 20 }, (_, i) => i);
    const output = shuffle(input, new SeededRandom(7));
    expect(output).not.toEqual(input);
  });

  it('handles empty and single-element lists', () => {
    const rng = new SeededRandom(1);
    expect(shuffle([], rng)).toEqual([]);
    expect(shuffle(['only'], rng)).toEqual(['only']);
  });
});
