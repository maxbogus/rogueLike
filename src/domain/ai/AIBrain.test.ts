import { describe, expect, it } from 'vitest';
import { threatScore, type EntityConfig } from '../../data/entities';
import { Tile, type GeneratedFloor } from '../../procedural/DungeonGenerator';
import { SeededRandom } from '../../procedural/random';
import { CALIBRATED_COMBAT_TUNING } from '../combat/tuning';
import { Entity, type Position } from '../entities/Entity';
import { EntityFactory } from '../entities/EntityFactory';
import { act, assess, decide } from './AIBrain';

const at = (x: number, y: number): Position => ({ x, y });

function flatMap(width = 6, height = 4, walls: Position[] = []): GeneratedFloor {
  const tiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => Tile.Floor),
  );
  for (const w of walls) {
    tiles[w.y][w.x] = Tile.Wall;
  }
  return {
    width,
    height,
    tiles,
    rooms: [],
    start: at(1, 1),
    stairs: at(width - 2, height - 2),
    theme: { floor: 1, worldLevel: 0, name: 'test' },
    kind: 'wild',
  };
}

function customEntity(overrides: Partial<EntityConfig> & { id: string }, pos: Position): Entity {
  const config: EntityConfig = {
    name: overrides.id,
    glyph: 'X',
    color: '#ffffff',
    kind: 'monster',
    stats: { hp: 10, attack: 5, defence: 1, speed: 1 },
    behavior: 'hunt',
    actorType: 'rational',
    faction: 'monster',
    relations: { player: 'hostile' },
    ...overrides,
  };
  return new Entity(config, pos);
}

describe('assess', () => {
  it('finds the nearest hostile target by relations, ignoring non-hostiles and dead', () => {
    const escalator = EntityFactory.create('escalator', at(0, 0));
    const zen = EntityFactory.create('zen_master', at(1, 0));
    const deadCommoner = EntityFactory.create('commoner', at(1, 0));
    deadCommoner.stats.hp = 0;
    const player = EntityFactory.createPlayer(at(3, 0));
    const result = assess(escalator, [zen, deadCommoner, player]);

    expect(result.target?.configId).toBe('protagonist');
    expect(result.targetId).toBe('protagonist');
    expect(result.distance).toBe(3);
  });

  it('returns no target when nothing hostile is present', () => {
    const player = EntityFactory.createPlayer(at(0, 0));
    const zen = EntityFactory.create('zen_master', at(2, 0));
    const result = assess(player, [zen]);

    expect(result.target).toBeNull();
    expect(result.targetId).toBeNull();
  });

  it('reports tuned threat scores for the comparison', () => {
    const player = EntityFactory.createPlayer(at(0, 0));
    const escalator = EntityFactory.create('escalator', at(1, 0));
    const result = assess(player, [escalator]);

    expect(result.selfThreat).toBeCloseTo(
      threatScore(player.stats, CALIBRATED_COMBAT_TUNING.weights),
    );
    expect(result.targetThreat).toBeCloseTo(
      threatScore(escalator.stats, CALIBRATED_COMBAT_TUNING.weights),
    );
    expect(result.targetThreat).toBeGreaterThan(result.selfThreat);
  });
});

describe('decide', () => {
  it('attacks an adjacent hostile it decides to fight', () => {
    const escalator = EntityFactory.create('escalator', at(0, 0));
    const player = EntityFactory.createPlayer(at(1, 0));
    expect(decide(escalator, [player])).toEqual({ action: 'attack', targetId: 'protagonist' });
  });

  it('hunts a hostile that is not adjacent yet', () => {
    const escalator = EntityFactory.create('escalator', at(0, 0));
    const player = EntityFactory.createPlayer(at(3, 2));
    const decision = decide(escalator, [player]);

    expect(decision.action).toBe('hunt');
    expect(decision.targetId).toBe('protagonist');
  });

  it('flees when outmatched (rational actor)', () => {
    const commoner = EntityFactory.create('commoner', at(0, 0));
    const escalator = EntityFactory.create('escalator', at(1, 0));
    expect(decide(commoner, [escalator])).toEqual({ action: 'flee', targetId: 'escalator' });
  });

  it('rule_following actors flee by role regardless of strength', () => {
    const skeptic = EntityFactory.create('skeptic', at(0, 0));
    const player = EntityFactory.createPlayer(at(1, 0));
    expect(decide(skeptic, [player]).action).toBe('flee');
  });

  it('irrational actors fight even an overwhelming foe', () => {
    const escalator = EntityFactory.create('escalator', at(0, 0));
    const boss = customEntity(
      {
        id: 'boss',
        stats: { hp: 100, attack: 50, defence: 0, speed: 5 },
        faction: 'npc',
        relations: { monster: 'hostile' },
      },
      at(1, 0),
    );
    expect(threatScore(boss.stats, CALIBRATED_COMBAT_TUNING.weights)).toBeGreaterThan(
      threatScore(escalator.stats, CALIBRATED_COMBAT_TUNING.weights),
    );
    expect(decide(escalator, [boss]).action).toBe('attack');
  });

  it('falls back to the configured behavior when no hostile is in sight', () => {
    expect(decide(EntityFactory.create('commoner', at(0, 0)), []).action).toBe('wander');
    expect(decide(EntityFactory.create('elder', at(0, 0)), []).action).toBe('idle');
    expect(decide(EntityFactory.create('escalator', at(0, 0)), []).action).toBe('hunt');
    expect(decide(EntityFactory.create('child', at(0, 0)), []).action).toBe('flee');
  });

  it('treats a friendly pair as no target', () => {
    const zen = EntityFactory.create('zen_master', at(0, 0));
    const player = EntityFactory.createPlayer(at(1, 0));
    expect(decide(zen, [player]).action).toBe('idle');
  });
});

describe('act', () => {
  it('resolves an attack and deals damage', () => {
    const escalator = EntityFactory.create('escalator', at(0, 0));
    const player = EntityFactory.createPlayer(at(1, 0));
    const result = act(escalator, [player]);

    expect(result.action).toBe('attack');
    expect(result.damage).toBe(2);
    expect(player.hp).toBe(8);
    expect(result.moved).toBe(false);
  });

  it('hunts: steps closer to the target on the map', () => {
    const escalator = EntityFactory.create('escalator', at(1, 1));
    const player = EntityFactory.createPlayer(at(3, 1));
    const result = act(escalator, [player], { map: flatMap() });

    expect(result.action).toBe('hunt');
    expect(result.moved).toBe(true);
    expect(escalator.position).toEqual({ x: 2, y: 1 });
  });

  it('flees: steps away from the threat on the map', () => {
    const commoner = EntityFactory.create('commoner', at(2, 1));
    const escalator = EntityFactory.create('escalator', at(1, 1));
    const result = act(commoner, [escalator], { map: flatMap() });

    expect(result.action).toBe('flee');
    expect(result.moved).toBe(true);
    expect(commoner.position).toEqual({ x: 3, y: 1 });
  });

  it('does not move when a wall blocks the chase', () => {
    const escalator = EntityFactory.create('escalator', at(1, 1));
    const player = EntityFactory.createPlayer(at(3, 1));
    const map = flatMap(6, 4, [at(2, 1)]);
    const result = act(escalator, [player], { map });

    expect(result.action).toBe('hunt');
    expect(result.moved).toBe(false);
    expect(escalator.position).toEqual({ x: 1, y: 1 });
  });

  it('idles without moving when nothing threatens it', () => {
    const elder = EntityFactory.create('elder', at(1, 1));
    const result = act(elder, [], { map: flatMap() });

    expect(result.action).toBe('idle');
    expect(result.moved).toBe(false);
    expect(elder.position).toEqual({ x: 1, y: 1 });
  });

  it('wanders one step when no hostile is present', () => {
    const commoner = EntityFactory.create('commoner', at(1, 1));
    const result = act(commoner, [], { map: flatMap(), rng: new SeededRandom(1) });

    expect(result.action).toBe('wander');
    expect(result.moved).toBe(true);
    expect(commoner.position).not.toEqual({ x: 1, y: 1 });
  });
});
