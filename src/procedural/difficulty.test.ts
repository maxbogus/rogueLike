import { describe, expect, it } from 'vitest';
import { difficultyForFloor, scaleStats } from './difficulty';

describe('difficultyForFloor', () => {
  it('has a baseline at floor 1', () => {
    const diff = difficultyForFloor(1);
    expect(diff.floor).toBe(1);
    expect(diff.statScale).toBe(1);
    expect(diff.monsterCount).toBe(1);
    expect(diff.roomCount).toBe(7);
  });

  it('grows stat scale, actor budget and room budget with depth', () => {
    const shallow = difficultyForFloor(1);
    const mid = difficultyForFloor(3);
    const deep = difficultyForFloor(9);

    expect(mid.statScale).toBeGreaterThan(shallow.statScale);
    expect(deep.statScale).toBeGreaterThan(mid.statScale);
    expect(mid.monsterCount).toBeGreaterThan(shallow.monsterCount);
    expect(deep.monsterCount).toBeGreaterThan(mid.monsterCount);
    expect(mid.roomCount).toBeGreaterThan(shallow.roomCount);
    expect(deep.roomCount).toBeGreaterThan(mid.roomCount);
  });

  it('caps the room budget and clamps non-positive floors to floor 1', () => {
    expect(difficultyForFloor(99).roomCount).toBe(14);
    expect(difficultyForFloor(0)).toEqual(difficultyForFloor(1));
    expect(difficultyForFloor(-3)).toEqual(difficultyForFloor(1));
  });
});

describe('scaleStats', () => {
  const base = { hp: 10, attack: 4, defence: 2, speed: 3 };

  it('returns the same stats on floor 1', () => {
    expect(scaleStats(base, 1)).toEqual(base);
  });

  it('scales hp/attack/defence with depth but leaves speed untouched', () => {
    const scaled = scaleStats(base, 9);
    expect(scaled.hp).toBeGreaterThan(base.hp);
    expect(scaled.attack).toBeGreaterThan(base.attack);
    expect(scaled.defence).toBeGreaterThan(base.defence);
    expect(scaled.speed).toBe(base.speed);
  });

  it('does not mutate the input stats', () => {
    const copy = { ...base };
    scaleStats(base, 5);
    expect(base).toEqual(copy);
  });
});
