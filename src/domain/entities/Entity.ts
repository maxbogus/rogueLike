import {
  threatScore as computeThreatScore,
  type ActorType,
  type EntityBehavior,
  type EntityConfig,
  type EntityStats,
  type Faction,
  type PlayerConfig,
  type Relation,
  type ThreatWeights,
} from '../../data/entities';

export interface Position {
  x: number;
  y: number;
}

function isPlayerConfig(config: EntityConfig): config is PlayerConfig {
  return 'startingInventory' in config;
}

/**
 * A live instance built from an `EntityConfig`. Pure domain object (no Phaser).
 * Values are copied from the config so an instance never mutates the shared registry.
 */
export class Entity {
  readonly configId: string;
  readonly name: string;
  readonly glyph: string;
  readonly color: string;
  readonly kind: EntityConfig['kind'];
  readonly faction: Faction;
  readonly actorType: ActorType;
  readonly relations: Partial<Record<Faction, Relation>>;
  stats: EntityStats;
  behavior: EntityBehavior;
  position: Position;
  inventory: string[];

  constructor(config: EntityConfig, position: Position) {
    this.configId = config.id;
    this.name = config.name;
    this.glyph = config.glyph;
    this.color = config.color;
    this.kind = config.kind;
    this.faction = config.faction;
    this.actorType = config.actorType;
    this.relations = { ...config.relations };
    this.stats = { ...config.stats };
    this.behavior = config.behavior;
    this.position = { ...position };
    this.inventory = isPlayerConfig(config) ? [...config.startingInventory] : [];
  }

  get hp(): number {
    return this.stats.hp;
  }

  isAlive(): boolean {
    return this.stats.hp > 0;
  }

  threatScore(weights?: ThreatWeights): number {
    return computeThreatScore(this.stats, weights);
  }
}
