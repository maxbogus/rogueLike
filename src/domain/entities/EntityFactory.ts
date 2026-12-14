import { ENTITIES, PLAYER_CONFIG_ID } from '../../data/entities';
import { Entity, type Position } from './Entity';

/** Builds live `Entity` instances from the config registry. Pure domain, no Phaser. */
export class EntityFactory {
  /** Create any entity (monster, NPC or player) by config id. Throws on unknown id. */
  static create(configId: string, position: Position = { x: 0, y: 0 }): Entity {
    const config = ENTITIES[configId];
    if (!config) {
      throw new Error(`Unknown entity config: '${configId}'`);
    }
    return new Entity(config, position);
  }

  /** Create the protagonist (player) from the dedicated config. */
  static createPlayer(position: Position = { x: 0, y: 0 }): Entity {
    return EntityFactory.create(PLAYER_CONFIG_ID, position);
  }
}
