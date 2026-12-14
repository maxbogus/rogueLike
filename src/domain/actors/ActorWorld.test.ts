import { describe, expect, it } from 'vitest';
import { Tile, type GeneratedFloor } from '../../procedural/DungeonGenerator';
import { act } from '../ai/AIBrain';
import type { Position } from '../entities/Entity';
import { EntityFactory } from '../entities/EntityFactory';
import { runActorTurns, spawnActors } from './ActorWorld';

const at = (x: number, y: number): Position => ({ x, y });

function flatMap(width = 10, height = 6): GeneratedFloor {
  return {
    width,
    height,
    tiles: Array.from({ length: height }, () => Array.from({ length: width }, () => Tile.Floor)),
    rooms: [],
    start: at(0, 0),
    stairs: at(width - 1, height - 1),
    theme: { floor: 1, worldLevel: 0, name: 'test' },
    kind: 'wild',
  };
}

describe('NPC actors', () => {
  it('an NPC attacks a weaker hostile monster', () => {
    const strongFonter = EntityFactory.create('strong_fonter', at(0, 0));
    const appropriator = EntityFactory.create('appropriator', at(1, 0));
    const result = act(strongFonter, [appropriator]);

    expect(result.action).toBe('attack');
    expect(result.targetId).toBe('appropriator');
    expect(appropriator.hp).toBe(4);
  });

  it('a weak NPC flees an outmatching monster', () => {
    const commoner = EntityFactory.create('commoner', at(0, 0));
    const escalator = EntityFactory.create('escalator', at(1, 0));
    expect(act(commoner, [escalator]).action).toBe('flee');
  });
});

describe('monster vs NPC war', () => {
  it('a monster attacks a hostile NPC and the NPC takes damage', () => {
    const escalator = EntityFactory.create('escalator', at(0, 0));
    const commoner = EntityFactory.create('commoner', at(1, 0));
    const result = act(escalator, [commoner]);

    expect(result.action).toBe('attack');
    expect(result.targetId).toBe('commoner');
    expect(result.damage).toBe(3);
    expect(commoner.hp).toBe(2);
  });

  it('monsters and NPCs trade blows across turns (war is emergent)', () => {
    const escalator = EntityFactory.create('escalator', at(1, 1));
    const strongFonter = EntityFactory.create('strong_fonter', at(2, 1));
    const log = runActorTurns([escalator, strongFonter], { map: flatMap(), turns: 2 });

    expect(log.some((entry) => entry.configId === 'escalator' && entry.damage > 0)).toBe(true);
    expect(log.some((entry) => entry.configId === 'strong_fonter' && entry.damage > 0)).toBe(true);
  });
});

describe('emergent actor simulation', () => {
  it('a strong actor pursues a hostile across turns', () => {
    const strong = EntityFactory.create('strong_fonter', at(1, 1));
    const escalator = EntityFactory.create('escalator', at(5, 1));
    const log = runActorTurns([strong, escalator], { map: flatMap(), turns: 4 });
    const strongTurns = log.filter((entry) => entry.configId === 'strong_fonter');

    expect(strongTurns.some((entry) => entry.action === 'hunt' || entry.action === 'attack')).toBe(
      true,
    );
    expect(strong.position.x).toBeGreaterThan(1);
  });

  it('a weak actor flees from a monster', () => {
    const escalator = EntityFactory.create('escalator', at(1, 1));
    const commoner = EntityFactory.create('commoner', at(5, 1));
    const log = runActorTurns([escalator, commoner], { map: flatMap(), turns: 1 });
    const commonerTurn = log.find((entry) => entry.configId === 'commoner');

    expect(commonerTurn?.action).toBe('flee');
    expect(commoner.position.x).toBeGreaterThan(5);
  });

  it('zen_master never attacks and is never attacked', () => {
    const zen = EntityFactory.create('zen_master', at(3, 1));
    const escalator = EntityFactory.create('escalator', at(4, 1));
    const commoner = EntityFactory.create('commoner', at(2, 1));
    const log = runActorTurns([zen, escalator, commoner], { map: flatMap(), turns: 3 });
    const zenTurns = log.filter((entry) => entry.configId === 'zen_master');

    expect(zenTurns.length).toBeGreaterThan(0);
    expect(zenTurns.every((entry) => entry.action !== 'attack')).toBe(true);
    expect(log.every((entry) => entry.targetId !== 'zen_master')).toBe(true);
    expect(zen.hp).toBe(12);
  });
});

describe('spawnActors', () => {
  it('builds actors from config ids and positions', () => {
    const actors = spawnActors([
      { id: 'escalator', position: at(1, 1) },
      { id: 'commoner', position: at(4, 2) },
    ]);

    expect(actors.map((actor) => actor.configId)).toEqual(['escalator', 'commoner']);
    expect(actors[1].position).toEqual({ x: 4, y: 2 });
  });
});
