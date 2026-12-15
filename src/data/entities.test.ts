import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THREAT_WEIGHTS,
  ENTITIES,
  PLAYER_CONFIG_ID,
  threatScore,
  validateEntities,
  type EntityConfig,
  type EntityStats,
  type ThreatWeights,
} from './entities';

const baseStats: EntityStats = { hp: 10, attack: 2, defence: 2, speed: 1 };

describe('threatScore', () => {
  it('is deterministic and matches the formula', () => {
    const expected =
      (baseStats.attack * baseStats.hp * (1 + baseStats.speed)) / (baseStats.defence + 1);
    expect(threatScore(baseStats)).toBe(expected);
    expect(threatScore(baseStats)).toBe(threatScore(baseStats));
  });

  it('rises with attack and hp, falls with defence', () => {
    const stronger = { ...baseStats, attack: baseStats.attack + 3 };
    const tougher = { ...baseStats, defence: baseStats.defence + 3 };
    expect(threatScore(stronger)).toBeGreaterThan(threatScore(baseStats));
    expect(threatScore(tougher)).toBeLessThan(threatScore(baseStats));
  });
});

describe('threatScore weights', () => {
  it('exposes DEFAULT_THREAT_WEIGHTS that reproduce the original formula', () => {
    expect(DEFAULT_THREAT_WEIGHTS).toEqual({ attack: 1, hp: 1, speed: 1, defence: 1 });
    const expected =
      (baseStats.attack * baseStats.hp * (1 + baseStats.speed)) / (baseStats.defence + 1);
    expect(threatScore(baseStats, DEFAULT_THREAT_WEIGHTS)).toBe(expected);
  });

  it('accepts custom weights', () => {
    const calibrated: ThreatWeights = { attack: 0.5, hp: 0.25, speed: 0.25, defence: 1 };
    const weighted = threatScore(baseStats, calibrated);
    expect(weighted).not.toBe(threatScore(baseStats));
    expect(weighted).toBeGreaterThan(0);
  });
});

describe('ENTITIES registry', () => {
  it('contains the protagonist and all archetypes', () => {
    const required = [
      'protagonist',
      'escalator',
      'appropriator',
      'skeptic',
      'zen_master',
      'commoner',
      'strong_fonter',
      'child',
      'elder',
    ];
    for (const id of required) {
      expect(ENTITIES[id]).toBeDefined();
    }
    expect(ENTITIES[PLAYER_CONFIG_ID].kind).toBe('player');
  });

  it('passes validation with no errors', () => {
    const result = validateEntities();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('makes monsters hostile to NPCs and NPCs hostile to monsters', () => {
    for (const cfg of Object.values(ENTITIES)) {
      if (cfg.kind === 'monster' && cfg.id !== 'skeptic') {
        expect(cfg.relations.npc).toBe('hostile');
      }
      if (cfg.kind === 'npc' && cfg.faction !== 'zen_master') {
        expect(cfg.relations.monster).toBe('hostile');
      }
    }
  });

  it('keeps zen_master non-hostile and idle', () => {
    const zen = ENTITIES.zen_master;
    expect(Object.values(zen.relations)).not.toContain('hostile');
    expect(zen.behavior).toBe('idle');
  });

  it('gives every NPC an interaction and no monster one', () => {
    for (const cfg of Object.values(ENTITIES)) {
      if (cfg.kind === 'npc') {
        expect(cfg.interaction).toBeDefined();
      } else {
        expect(cfg.interaction).toBeUndefined();
      }
    }
  });
});

describe('validateEntities', () => {
  const valid: EntityConfig = {
    id: 'dummy',
    name: 'Dummy',
    glyph: 'd',
    color: '#ffffff',
    kind: 'monster',
    stats: { hp: 1, attack: 0, defence: 0, speed: 0 },
    behavior: 'idle',
    actorType: 'rational',
    faction: 'monster',
    relations: {},
  };

  it('accepts a minimal valid config', () => {
    expect(validateEntities({ dummy: valid }).ok).toBe(true);
  });

  it('rejects a mismatched id key', () => {
    const result = validateEntities({ wrongKey: valid });
    expect(result.ok).toBe(false);
    expect(result.errors.join()).toContain('must match its key');
  });

  it('rejects a multi-character glyph and non-positive hp', () => {
    const bad: EntityConfig = { ...valid, glyph: '##', stats: { ...valid.stats, hp: 0 } };
    const result = validateEntities({ dummy: bad });
    expect(result.ok).toBe(false);
    const text = result.errors.join('|');
    expect(text).toContain('glyph');
    expect(text).toContain('hp');
  });

  it('rejects invalid faction, behavior and relations', () => {
    const bad = {
      ...valid,
      faction: 'aliens',
      behavior: 'dance',
      relations: { ghosts: 'friendly', monster: 'besotted' },
    } as unknown as EntityConfig;
    const result = validateEntities({ dummy: bad });
    expect(result.ok).toBe(false);
    const text = result.errors.join('|');
    expect(text).toContain('invalid faction');
    expect(text).toContain('invalid behavior');
    expect(text).toContain('invalid relation faction');
    expect(text).toContain('invalid relation');
  });

  it('rejects an invalid actorType', () => {
    const bad = { ...valid, actorType: 'chaotic' } as unknown as EntityConfig;
    const result = validateEntities({ dummy: bad });
    expect(result.ok).toBe(false);
    expect(result.errors.join()).toContain('invalid actorType');
  });

  it('accepts a valid NPC interaction and rejects a malformed one', () => {
    const npc: EntityConfig = {
      ...valid,
      kind: 'npc',
      interaction: { kind: 'item', itemId: 'potion', cost: { integrity: 2 }, lines: ['hi'] },
    };
    expect(validateEntities({ dummy: npc }).ok).toBe(true);

    const bad = {
      ...valid,
      kind: 'npc',
      interaction: { kind: 'item', cost: { integrity: 0 }, lines: [] },
    } as unknown as EntityConfig;
    const result = validateEntities({ dummy: bad });
    expect(result.ok).toBe(false);
    const text = result.errors.join('|');
    expect(text).toContain('itemId');
    expect(text).toContain('integrity must be positive');
    expect(text).toContain('at least one line');
  });

  it('requires a cost for item interactions (no free items)', () => {
    const free = {
      ...valid,
      kind: 'npc',
      interaction: { kind: 'item', itemId: 'potion', lines: ['hi'] },
    } as unknown as EntityConfig;
    expect(validateEntities({ dummy: free }).errors.join('|')).toContain('no free items');

    const energyPriced: EntityConfig = {
      ...valid,
      kind: 'npc',
      interaction: { kind: 'item', itemId: 'potion', cost: { energy: 10 }, lines: ['hi'] },
    };
    expect(validateEntities({ dummy: energyPriced }).ok).toBe(true);

    const tradePriced: EntityConfig = {
      ...valid,
      kind: 'npc',
      interaction: {
        kind: 'item',
        itemId: 'potion',
        cost: { trade: 'memory_fragment' },
        lines: ['hi'],
      },
    };
    expect(validateEntities({ dummy: tradePriced }).ok).toBe(true);
  });

  it('rejects an interaction on a non-NPC entity', () => {
    const monster = {
      ...valid,
      interaction: { kind: 'dialogue', lines: ['hi'] },
    } as unknown as EntityConfig;
    const result = validateEntities({ dummy: monster });
    expect(result.ok).toBe(false);
    expect(result.errors.join()).toContain('only valid for NPCs');
  });
});
