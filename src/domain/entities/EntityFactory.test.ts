import { describe, expect, it } from 'vitest';
import { ENTITIES, PLAYER, threatScore } from '../../data/entities';
import { EntityFactory } from './EntityFactory';

describe('EntityFactory.create', () => {
  it('builds a monster from its config', () => {
    const escalator = EntityFactory.create('escalator', { x: 3, y: 4 });
    const config = ENTITIES.escalator;

    expect(escalator.configId).toBe('escalator');
    expect(escalator.kind).toBe('monster');
    expect(escalator.stats).toEqual(config.stats);
    expect(escalator.behavior).toBe(config.behavior);
    expect(escalator.glyph).toBe(config.glyph);
    expect(escalator.faction).toBe(config.faction);
    expect(escalator.actorType).toBe(config.actorType);
    expect(escalator.position).toEqual({ x: 3, y: 4 });
    expect(escalator.inventory).toEqual([]);
  });

  it('throws on an unknown config id', () => {
    expect(() => EntityFactory.create('does_not_exist')).toThrow(/Unknown entity config/);
  });

  it('copies stats so an instance does not mutate the shared registry', () => {
    const entity = EntityFactory.create('skeptic');
    entity.stats.hp = 999;
    expect(ENTITIES.skeptic.stats.hp).not.toBe(999);
  });

  it('defaults position to the origin', () => {
    expect(EntityFactory.create('commoner').position).toEqual({ x: 0, y: 0 });
  });
});

describe('EntityFactory.createPlayer', () => {
  it('builds the protagonist with starting inventory from config', () => {
    const player = EntityFactory.createPlayer({ x: 1, y: 1 });

    expect(player.kind).toBe('player');
    expect(player.configId).toBe(PLAYER.id);
    expect(player.inventory).toEqual(PLAYER.startingInventory);
    expect(player.position).toEqual({ x: 1, y: 1 });
  });

  it('gives the player an independent inventory array', () => {
    const player = EntityFactory.createPlayer();
    player.inventory.push('extra');
    expect(PLAYER.startingInventory).not.toContain('extra');
  });
});

describe('Entity helpers', () => {
  it('exposes threatScore matching the config stats', () => {
    const player = EntityFactory.createPlayer();
    expect(player.threatScore()).toBe(threatScore(PLAYER.stats));
  });

  it('reports alive while hp > 0', () => {
    const player = EntityFactory.createPlayer();
    expect(player.isAlive()).toBe(true);
    player.stats.hp = 0;
    expect(player.isAlive()).toBe(false);
  });

  it('exposes actorType from the config', () => {
    expect(EntityFactory.create('escalator').actorType).toBe('irrational');
    expect(EntityFactory.create('skeptic').actorType).toBe('rule_following');
    expect(EntityFactory.createPlayer().actorType).toBe('rational');
  });
});
