import { describe, expect, it } from 'vitest';
import type { EntityConfig } from '../../data/entities';
import { Entity, type Position } from '../entities/Entity';
import { EntityFactory } from '../entities/EntityFactory';
import { computeDamage, decideIntent, isHostile, resolveAttack, resolveEncounter } from './Combat';
import { CALIBRATED_COMBAT_TUNING, UNCALIBRATED_COMBAT_TUNING } from './tuning';

const ORIGIN: Position = { x: 0, y: 0 };

/** Builds an ad-hoc entity from a custom config (test-only, not part of ENTITIES). */
function customEntity(overrides: Partial<EntityConfig> & { id: string }): Entity {
  const config: EntityConfig = {
    name: overrides.id,
    glyph: 'X',
    color: '#ffffff',
    kind: 'monster',
    stats: { hp: 10, attack: 5, defence: 1, speed: 1 },
    behavior: 'hunt',
    faction: 'monster',
    relations: { player: 'hostile' },
    actorType: 'rational',
    ...overrides,
  };
  return new Entity(config, ORIGIN);
}

describe('computeDamage', () => {
  it('subtracts defence from attack', () => {
    expect(computeDamage(5, 2)).toBe(3);
  });

  it('is always at least 1', () => {
    expect(computeDamage(2, 5)).toBe(1);
    expect(computeDamage(3, 3)).toBe(1);
  });
});

describe('resolveAttack — one formula for player/monster/npc', () => {
  it('player attacks a monster', () => {
    const player = EntityFactory.createPlayer();
    const monster = EntityFactory.create('skeptic');
    const result = resolveAttack(player, monster);

    // player.attack 2 - skeptic.defence 3 = -1 -> min 1
    expect(result.damage).toBe(1);
    expect(monster.hp).toBe(6);
    expect(result.killed).toBe(false);
  });

  it('monster attacks the player (player <-> monster)', () => {
    const monster = EntityFactory.create('escalator');
    const player = EntityFactory.createPlayer();
    const result = resolveAttack(monster, player);

    // escalator.attack 4 - player.defence 2 = 2
    expect(result.damage).toBe(2);
    expect(player.hp).toBe(8);
  });

  it('npc attacks a monster', () => {
    const npc = EntityFactory.create('strong_fonter');
    const monster = EntityFactory.create('appropriator');
    const result = resolveAttack(npc, monster);

    // strong_fonter.attack 3 - appropriator.defence 1 = 2
    expect(result.damage).toBe(2);
    expect(monster.hp).toBe(4);
  });

  it('clamps hp at zero and flags a kill', () => {
    const attacker = customEntity({
      id: 'brute',
      stats: { hp: 10, attack: 99, defence: 0, speed: 0 },
    });
    const target = EntityFactory.create('child');
    const result = resolveAttack(attacker, target);

    expect(target.hp).toBe(0);
    expect(target.isAlive()).toBe(false);
    expect(result.killed).toBe(true);
  });
});

describe('isHostile', () => {
  it('detects player <-> monster hostility', () => {
    const player = EntityFactory.createPlayer();
    const monster = EntityFactory.create('escalator');
    expect(isHostile(player, monster)).toBe(true);
    expect(isHostile(monster, player)).toBe(true);
  });

  it('detects monster <-> npc hostility', () => {
    const monster = EntityFactory.create('escalator');
    const npc = EntityFactory.create('commoner');
    expect(isHostile(monster, npc)).toBe(true);
  });

  it('is false for friendly pairs', () => {
    const player = EntityFactory.createPlayer();
    const zen = EntityFactory.create('zen_master');
    expect(isHostile(player, zen)).toBe(false);
    expect(isHostile(zen, player)).toBe(false);
  });
});

describe('decideIntent — game-theory actor model', () => {
  it('rational fights when at least as strong, flees when weaker', () => {
    const strong = EntityFactory.create('strong_fonter'); // threat 20
    const appropriator = EntityFactory.create('appropriator'); // threat 18
    expect(decideIntent(strong, appropriator)).toBe('fight');

    const weak = EntityFactory.create('commoner'); // threat 5
    const escalator = EntityFactory.create('escalator'); // threat 32
    expect(decideIntent(weak, escalator)).toBe('flee');
  });

  it('rational fights on equal threat', () => {
    const a = customEntity({ id: 'twin_a' });
    const b = customEntity({ id: 'twin_b' });
    expect(decideIntent(a, b)).toBe('fight');
  });

  it('irrational fights regardless of threat (no self-preservation)', () => {
    const escalator = EntityFactory.create('escalator');
    const boss = customEntity({
      id: 'boss',
      stats: { hp: 100, attack: 50, defence: 50, speed: 5 },
    });
    expect(boss.threatScore()).toBeGreaterThan(escalator.threatScore());
    expect(decideIntent(escalator, boss)).toBe('fight');
  });

  it('rule_following follows its role: hunt -> fight, otherwise -> flee', () => {
    const guardian = customEntity({
      id: 'guardian',
      behavior: 'hunt',
      actorType: 'rule_following',
    });
    const weak = EntityFactory.create('commoner');
    expect(decideIntent(guardian, weak)).toBe('fight');

    // skeptic: rule_following + wander -> flees even against a weaker foe
    const skeptic = EntityFactory.create('skeptic'); // threat 7
    const child = EntityFactory.create('child'); // threat 0
    expect(skeptic.threatScore()).toBeGreaterThan(child.threatScore());
    expect(decideIntent(skeptic, child)).toBe('flee');
  });
});

describe('resolveEncounter — weak flees rule', () => {
  it('two rationals: the weaker flees (player <-> monster)', () => {
    const player = EntityFactory.createPlayer(); // threat ~13.3
    const escalator = EntityFactory.create('escalator'); // threat 32
    const result = resolveEncounter(player, escalator);

    expect(result.hostile).toBe(true);
    expect(result.intents).toEqual(['flee', 'fight']);
    expect(result.fleers).toEqual([player]);
    expect(player.behavior).toBe('flee');
    expect(escalator.behavior).not.toBe('flee');
  });

  it('irrational attacker vs weaker rational: the rational flees', () => {
    const escalator = EntityFactory.create('escalator');
    const commoner = EntityFactory.create('commoner');
    const result = resolveEncounter(escalator, commoner);

    expect(result.intents).toEqual(['fight', 'flee']);
    expect(result.fleers).toEqual([commoner]);
    expect(commoner.behavior).toBe('flee');
    expect(escalator.behavior).toBe('hunt');
  });

  it('rule_following vs rational: the role-follower flees by script', () => {
    const skeptic = EntityFactory.create('skeptic'); // rule_following, threat 7
    const player = EntityFactory.createPlayer(); // rational, threat ~13.3
    const result = resolveEncounter(skeptic, player);

    expect(result.fleers).toEqual([skeptic]);
    expect(skeptic.behavior).toBe('flee');
    expect(player.behavior).not.toBe('flee');
  });

  it('equal rationals: nobody flees', () => {
    const a = customEntity({ id: 'twin_a', faction: 'player', relations: { monster: 'hostile' } });
    const b = customEntity({ id: 'twin_b', faction: 'monster', relations: { player: 'hostile' } });
    const result = resolveEncounter(a, b);

    expect(result.fleers).toEqual([]);
    expect(result.intents).toEqual(['fight', 'fight']);
  });

  it('non-hostile pair: no encounter', () => {
    const player = EntityFactory.createPlayer();
    const zen = EntityFactory.create('zen_master');
    const result = resolveEncounter(player, zen);

    expect(result.hostile).toBe(false);
    expect(result.intents).toBeNull();
    expect(result.fleers).toEqual([]);
  });
});

describe('fleeThreshold — rational flees only when clearly outmatched', () => {
  it('fights a slightly stronger foe below the threshold', () => {
    const player = EntityFactory.createPlayer();
    const appropriator = EntityFactory.create('appropriator');
    expect(decideIntent(player, appropriator)).toBe('fight');
  });

  it('flees a much stronger foe above the threshold', () => {
    const player = EntityFactory.createPlayer();
    const escalator = EntityFactory.create('escalator');
    expect(decideIntent(player, escalator)).toBe('flee');
  });

  it('uncalibrated tuning flees at any disadvantage, calibrated fights', () => {
    const player = EntityFactory.createPlayer();
    const appropriator = EntityFactory.create('appropriator');
    expect(decideIntent(player, appropriator, UNCALIBRATED_COMBAT_TUNING)).toBe('flee');
    expect(decideIntent(player, appropriator, CALIBRATED_COMBAT_TUNING)).toBe('fight');
  });
});
