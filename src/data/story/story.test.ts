import { describe, expect, it } from 'vitest';
import { THEME_CYCLE_LENGTH, themeForFloor } from '../../procedural/DungeonGenerator';
import {
  ARCHETYPES,
  ARTIFACTS,
  DIFFICULTY_TIERS,
  FLOORS_PER_DIFFICULTY,
  FRAGMENTS,
  HERO,
  REVELATIONS,
  STORY,
  WORLD_LEVELS,
  WORLD_LEVEL_THRESHOLD,
  heroNameAt,
  isPrime,
  validateStory,
  type Story,
} from './index';

function errorText(story: Story): string {
  return validateStory(story).errors.join('\n');
}

function cloneStory(): Story {
  return JSON.parse(JSON.stringify(STORY)) as Story;
}

describe('story data', () => {
  it('has nine theme levels for the floor theme cycle', () => {
    expect(WORLD_LEVELS).toHaveLength(9);
    expect(WORLD_LEVELS.map((level) => level.floor)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('keeps world level 8 as the unrepresentable threshold between system and Logos', () => {
    expect(WORLD_LEVEL_THRESHOLD).toBe(8);
    expect(WORLD_LEVELS.some((level) => level.level === 8)).toBe(false);
  });

  it('has all four archetypes, memory fragments and artifacts', () => {
    expect(ARCHETYPES.map((archetype) => archetype.id).sort()).toEqual([
      'appropriator',
      'escalator',
      'skeptic',
      'zen_master',
    ]);
    expect(FRAGMENTS.some((fragment) => fragment.id.startsWith('M-'))).toBe(true);
    expect(FRAGMENTS.some((fragment) => fragment.id.startsWith('F-'))).toBe(true);
    expect(ARTIFACTS.length).toBeGreaterThan(0);
  });

  it('aligns world levels with the DungeonGenerator theme cycle', () => {
    expect(THEME_CYCLE_LENGTH).toBe(WORLD_LEVELS.length);
    for (const level of WORLD_LEVELS) {
      const theme = themeForFloor(level.floor, 2);
      expect(theme.floor).toBe(level.floor);
      expect(theme.worldLevel).toBe(level.level);
      expect(theme.name).toBe(level.title);
    }
    expect(themeForFloor(10, 2).name).toBe('Поток');
  });

  it('defines three prime difficulty tiers ending in the true "you are the system" tier', () => {
    expect(DIFFICULTY_TIERS.map((tier) => tier.tier)).toEqual([0, 1, 2]);
    expect(FLOORS_PER_DIFFICULTY).toEqual([7, 53, 211]);
    for (const floors of FLOORS_PER_DIFFICULTY) {
      expect(isPrime(floors)).toBe(true);
    }
    const finals = DIFFICULTY_TIERS.filter((tier) => tier.isFinal);
    expect(finals).toHaveLength(1);
    expect(finals[0].tier).toBe(2);
    expect(REVELATIONS.find((rev) => rev.id === 'REV-4')?.text).toBe('Ты и есть система.');
  });

  it('passes its own validator', () => {
    expect(validateStory(STORY)).toEqual({ ok: true, errors: [] });
  });
});

describe('story content (T4.1c)', () => {
  it('gives every world level a narrative description', () => {
    for (const level of WORLD_LEVELS) {
      expect(level.description.length).toBeGreaterThan(0);
    }
  });

  it('distributes memory fragments across the world levels', () => {
    const memoryLevels = WORLD_LEVELS.filter((level) =>
      level.fragments.some((id) => id.startsWith('M-')),
    );
    expect(memoryLevels.length).toBeGreaterThan(1);
  });

  it('distributes a varied artifact catalog across the world levels', () => {
    const types = new Set(ARTIFACTS.map((artifact) => artifact.type));
    expect(ARTIFACTS.length).toBeGreaterThan(1);
    expect(types.size).toBeGreaterThan(1);
    const placed = new Set(WORLD_LEVELS.flatMap((level) => level.artifacts));
    expect(placed.size).toBeGreaterThan(1);
  });
});

describe('heroNameAt', () => {
  it('hides the name before the name tier and reveals it on it', () => {
    const hero = { ...HERO, name: 'Алексей' };
    expect(heroNameAt(hero, 0)).toBe('REDACTED');
    expect(heroNameAt(hero, 1)).toBe('REDACTED');
    expect(heroNameAt(hero, 2)).toBe('Алексей');
  });

  it('falls back to REDACTED while the true name is not authored', () => {
    expect(heroNameAt(HERO, 2)).toBe('REDACTED');
  });
});

describe('name revelation aligns with worldLevel 9 «Имя» (T4.1d)', () => {
  it('reveals the name and REV-1 on the only tier where worldLevel 9 is reachable', () => {
    const nameTier = HERO.nameRevealedAtTier;
    expect(nameTier).toBe(2);
    for (const tier of DIFFICULTY_TIERS) {
      const reachesName = WORLD_LEVELS.some(
        (level) => themeForFloor(level.floor, tier.tier).worldLevel === 9,
      );
      expect(reachesName).toBe(tier.tier === nameTier);
    }
    const rev1 = REVELATIONS.find((rev) => rev.id === 'REV-1');
    expect(rev1?.revealedAtTier).toBe(nameTier);
    expect(DIFFICULTY_TIERS[nameTier].revelations).toContain('REV-1');
  });

  it('grants each tier a revelation the world depth supports', () => {
    expect(REVELATIONS.find((rev) => rev.id === 'REV-2')?.revealedAtTier).toBe(0);
    expect(REVELATIONS.find((rev) => rev.id === 'REV-3')?.revealedAtTier).toBe(1);
    expect(REVELATIONS.find((rev) => rev.id === 'REV-4')?.revealedAtTier).toBe(2);
  });
});

describe('validateStory', () => {
  it('rejects a rule revealed before its level', () => {
    const story = cloneStory();
    story.levels.find((level) => level.level === 1)!.rulesKnown.push('R-2');
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/R-2 is revealed early/);
  });

  it('rejects an archetype revealed before its level', () => {
    const story = cloneStory();
    story.levels.find((level) => level.level === 1)!.archetypes.push('escalator');
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/escalator' is revealed early/);
  });

  it('rejects a memory fragment confirmed before the culmination', () => {
    const story = cloneStory();
    story.fragments.find((fragment) => fragment.id === 'M-001')!.confirmedAtLevel = 5;
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/M-001.*before culmination/);
  });

  it('rejects a hero name leaked into a world level', () => {
    const story = cloneStory();
    story.hero = { ...story.hero, name: 'Алексей' };
    story.levels.find((level) => level.level === 3)!.tone = 'Алексей улыбнулся';
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/hero name leaks into world level 3/);
  });

  it('rejects an unknown rule id and a non-prime tier', () => {
    const story = cloneStory();
    story.levels.find((level) => level.level === 2)!.rulesKnown.push('R-99');
    story.tiers[0].floors = 8;
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/unknown rule 'R-99'/);
    expect(errors).toMatch(/floors 8 must be prime/);
  });

  it('rejects a revelation granted by the wrong tier', () => {
    const story = cloneStory();
    story.tiers[0].revelations.push('REV-4');
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/REV-4.*must match tier 0/);
  });

  it('rejects a final tier that is not last', () => {
    const story = cloneStory();
    story.tiers[0].isFinal = true;
    story.tiers[2].isFinal = false;
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/final tier must be the last difficulty tier/);
  });

  it('rejects an invalid fragment id and a mismatched kind', () => {
    const story = cloneStory();
    story.fragments.push({
      id: 'X-1',
      kind: 'skill',
      text: 'bad',
      revealedAtLevel: 0,
      confirmedAtLevel: 0,
    });
    story.fragments.find((fragment) => fragment.id === 'F-001')!.kind = 'memory';
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/X-1.*must match M-NNN or F-NNN/);
    expect(errors).toMatch(/F-001.*skill or emotion/);
  });

  it('rejects an artifact revealed before its level', () => {
    const story = cloneStory();
    story.artifacts.push({
      id: 'lens',
      name: 'Линза',
      type: 'natural',
      revealedAtLevel: 6,
      cost: {},
      beliefActive: true,
      description: 'x',
    });
    story.levels.find((level) => level.level === 2)!.artifacts.push('lens');
    const errors = errorText(story);
    expect(validateStory(story).ok).toBe(false);
    expect(errors).toMatch(/lens' is revealed early/);
  });
});
