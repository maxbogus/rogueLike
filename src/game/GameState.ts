import { ENTITIES, PLAYER, type NpcInteractionKind } from '../data/entities';
import { ITEMS, type Visibility } from '../data/items';
import { RECIPES } from '../data/recipes';
import { ARTIFACTS } from '../data/story/artifacts';
import { FLOORS_PER_DIFFICULTY, floorsForDifficulty } from '../data/story/tiers';
import { TRAPS } from '../data/traps';
import { TRAITS } from '../data/traits';
import { act } from '../domain/ai/AIBrain';
import { computeDamage } from '../domain/combat/Combat';
import type { Entity, Position } from '../domain/entities/Entity';
import { EntityFactory } from '../domain/entities/EntityFactory';
import { visibleCells, visionRadius } from '../domain/map/fog';
import { DungeonGenerator, type GeneratedFloor } from '../procedural/DungeonGenerator';
import { SeededRandom } from '../procedural/random';
import { rollLoot } from '../procedural/loot';
import { beliefPotency, realityForFloor } from '../procedural/reality';
import {
  monsterArrivalTurn,
  spawnArrivingMonster,
  spawnFloorItems,
  spawnFloorMonsters,
  spawnFloorResidents,
} from '../procedural/spawn';
import { materializeRecipe } from './materialize';
import {
  LEVEL_INTEGRITY_GAIN,
  awarenessFor,
  baseAttackFor,
  baseDefenceFor,
  maxIntegrityFor,
  xpForNextLevel,
} from './progression';
import { npcInteractionLines } from './storyView';
import { isTrapDetected, resolveTrapTrigger, type TrapPlacement, type TrapTrigger } from './traps';

export const SAVE_VERSION = 7;
export const DEFAULT_ENERGY = 100;
/** Energy spent to cast the «Воля» spell. */
export const SPELL_ENERGY_COST = 20;
/** Extra attack power added to the spell's damage before defence. */
export const SPELL_DAMAGE_BONUS = 3;
/** Energy recovered by resting for a turn. */
export const REST_ENERGY_GAIN = 15;
export const START_POSITION: Position = { x: 1, y: 1 };

/** Salt for the deterministic actor AI tick RNG (seed + floor + turns). */
const ACTOR_TICK_SALT = 15485863;

/** Outcome of the hero's bump attack against a monster (T4.5). */
export interface PlayerAttack {
  actorId: string;
  damage: number;
  killed: boolean;
  position: Position;
}

/** Outcome of the hero's energy-powered spell («Воля»). */
export interface PlayerSpell {
  actorId: string;
  damage: number;
  killed: boolean;
  position: Position;
  energySpent: number;
}

export interface Equipment {
  weapon: string | null;
  armor: string | null;
}

export interface FloorItem {
  itemId: string;
  position: Position;
}

/** A live monster or NPC placed on the current floor (T4.4). */
export interface FloorActor {
  /** Entity config id (monster or NPC). */
  id: string;
  position: Position;
  /** Remaining hp, seeded from the config (scaling belongs to the AI task). */
  hp: number;
  /** True once an NPC's interaction has been used (one-shot). */
  interacted: boolean;
}

/** Outcome of interacting with an NPC (T4.4). */
export interface NpcInteractionResult {
  /** Config id of the NPC. */
  npcId: string;
  kind: NpcInteractionKind;
  /** Item granted when `kind === 'item'`. */
  itemId?: string;
  /** Integrity paid for the item (0 when none). */
  costPaid: number;
  /** Energy paid for the item (0 when none). */
  energyPaid?: number;
  /** Item handed over in trade (undefined when none). */
  tradedItemId?: string;
  /** Lines shown to the hero. */
  lines: string[];
}

/** Deep copy of a generated floor so callers cannot mutate internal state. */
function cloneFloor(map: GeneratedFloor): GeneratedFloor {
  return {
    width: map.width,
    height: map.height,
    tiles: map.tiles.map((row) => [...row]),
    rooms: map.rooms.map((room) => ({ ...room })),
    start: { ...map.start },
    stairs: { ...map.stairs },
    theme: { ...map.theme },
    kind: map.kind,
  };
}

function cloneEquipment(equipment: Equipment): Equipment {
  return { weapon: equipment.weapon, armor: equipment.armor };
}

function cloneFloorItems(items: FloorItem[]): FloorItem[] {
  return items.map((item) => ({ itemId: item.itemId, position: { ...item.position } }));
}

function cloneTraps(traps: TrapPlacement[]): TrapPlacement[] {
  return traps.map((trap) => ({
    trapId: trap.trapId,
    position: { ...trap.position },
    triggered: trap.triggered,
  }));
}

function cloneActors(actors: FloorActor[]): FloorActor[] {
  return actors.map((actor) => ({
    id: actor.id,
    position: { ...actor.position },
    hp: actor.hp,
    interacted: actor.interacted,
  }));
}

function cloneTraitRanks(ranks: unknown): Record<string, number> {
  if (!ranks || typeof ranks !== 'object' || Array.isArray(ranks)) {
    return {};
  }
  const result: Record<string, number> = {};
  for (const [traitId, value] of Object.entries(ranks as Record<string, unknown>)) {
    if (typeof value === 'number' && value > 0) {
      result[traitId] = value;
    }
  }
  return result;
}

function createFloorActor(id: string, position: Position): FloorActor {
  return {
    id,
    position: { ...position },
    hp: ENTITIES[id]?.stats.hp ?? 0,
    interacted: false,
  };
}

function positionKey(position: Position): string {
  return `${position.x},${position.y}`;
}

/** Actors for a fresh floor: residents on inhabited floors, monsters on `wild`. */
function spawnActorsForFloor(map: GeneratedFloor, seed: number, floor: number): FloorActor[] {
  const spawns =
    map.kind === 'residential'
      ? spawnFloorResidents({ map, seed, floor })
      : spawnFloorMonsters({ map, seed, floor });
  return spawns.map((spawn) => createFloorActor(spawn.id, spawn.position));
}

/** Fresh per-run fields for a climb starting at `floor` (start and tier reset). */
function freshRun(seed: number, floor: number, difficulty: number) {
  const currentMap = DungeonGenerator.generate(seed, floor, { difficulty });
  return {
    integrity: PLAYER.stats.hp + difficulty * (PLAYER.statGrowth.hp ?? 0),
    energy: DEFAULT_ENERGY,
    awareness: 0,
    floor,
    position: { ...currentMap.start },
    currentMap,
    inventory: [...PLAYER.startingInventory],
    equipment: { weapon: null, armor: null },
    floorItems: spawnFloorItems({ map: currentMap, seed, floor }),
    actors: spawnActorsForFloor(currentMap, seed, floor),
    turnsOnFloor: 0,
    arrivals: 0,
    xp: 0,
    level: 0,
    traitPoints: 0,
    traitRanks: {} as Record<string, number>,
    traps: [] as TrapPlacement[],
    explored: visibleCells(currentMap, currentMap.start, visionRadius(0)),
  };
}

/** Serializable snapshot of a run. `version` drives save migrations (T1.4). */
export interface GameStateData {
  version: number;
  seed: number;
  /** HP analogue from `books/fiction-book` (spent on materialization). */
  integrity: number;
  energy: number;
  awareness: number;
  floor: number;
  /** Difficulty tier index (0-based); floor count comes from FLOORS_PER_DIFFICULTY. */
  difficulty: number;
  /** Highest difficulty tier unlocked so far (0-based). */
  unlockedDifficulty: number;
  position: Position;
  currentMap: GeneratedFloor;
  inventory: string[];
  equipment: Equipment;
  floorItems: FloorItem[];
  /** Monsters and NPCs present on the floor (T4.4). */
  actors: FloorActor[];
  /** Moves spent on the current floor — drives monster arrivals (T4.4). */
  turnsOnFloor: number;
  /** Monsters that have arrived on the current floor (arrival fires once). */
  arrivals: number;
  /** Experience toward the next level (T4.7). */
  xp: number;
  /** Character level/rank, 0-based (T4.7). */
  level: number;
  /** Unspent trait points (T4.7). */
  traitPoints: number;
  /** Chosen ranks per trait id (T4.7). */
  traitRanks: Record<string, number>;
  traps: TrapPlacement[];
  explored: string[];
}

/**
 * Aggregate holding the whole run state. Pure domain (no Phaser, no localStorage),
 * so it is fully testable in the node environment.
 */
export class GameState {
  data: GameStateData;

  private constructor(data: GameStateData) {
    this.data = data;
  }

  static createNew(
    seed: number = Math.floor(Math.random() * 2147483647),
    difficulty: number = 0,
  ): GameState {
    const tier = Math.max(0, Math.min(FLOORS_PER_DIFFICULTY.length - 1, Math.floor(difficulty)));
    return new GameState({
      version: SAVE_VERSION,
      seed,
      difficulty: tier,
      unlockedDifficulty: tier,
      ...freshRun(seed, 1, tier),
    });
  }

  static fromSave(data: GameStateData): GameState {
    const difficulty = typeof data.difficulty === 'number' ? data.difficulty : 0;
    const currentMap = data.currentMap
      ? cloneFloor(data.currentMap)
      : DungeonGenerator.generate(data.seed, data.floor, { difficulty });
    const equipment = data.equipment
      ? cloneEquipment(data.equipment)
      : { weapon: null, armor: null };
    const awareness = data.awareness ?? 0;
    const explored = Array.isArray(data.explored)
      ? [...data.explored]
      : visibleCells(currentMap, data.position, visionRadius(awareness));
    const actors = Array.isArray(data.actors)
      ? cloneActors(data.actors)
      : spawnActorsForFloor(currentMap, data.seed, data.floor);
    const unlockedDifficulty =
      typeof data.unlockedDifficulty === 'number' ? data.unlockedDifficulty : difficulty;
    return new GameState({
      version: data.version ?? SAVE_VERSION,
      seed: data.seed,
      integrity: data.integrity,
      energy: data.energy,
      awareness,
      floor: data.floor,
      difficulty,
      unlockedDifficulty,
      position: { ...data.position },
      currentMap,
      inventory: [...data.inventory],
      equipment,
      floorItems: data.floorItems ? cloneFloorItems(data.floorItems) : [],
      actors,
      turnsOnFloor: typeof data.turnsOnFloor === 'number' ? data.turnsOnFloor : 0,
      arrivals: typeof data.arrivals === 'number' ? data.arrivals : 0,
      xp: typeof data.xp === 'number' ? data.xp : 0,
      level: typeof data.level === 'number' ? data.level : 0,
      traitPoints: typeof data.traitPoints === 'number' ? data.traitPoints : 0,
      traitRanks: cloneTraitRanks(data.traitRanks),
      traps: Array.isArray(data.traps) ? cloneTraps(data.traps) : [],
      explored,
    });
  }

  toJSON(): GameStateData {
    return {
      ...this.data,
      position: { ...this.data.position },
      currentMap: cloneFloor(this.data.currentMap),
      inventory: [...this.data.inventory],
      equipment: cloneEquipment(this.data.equipment),
      floorItems: cloneFloorItems(this.data.floorItems),
      actors: cloneActors(this.data.actors),
      traitRanks: cloneTraitRanks(this.data.traitRanks),
      traps: cloneTraps(this.data.traps),
      explored: [...this.data.explored],
    };
  }

  get integrity(): number {
    return this.data.integrity;
  }

  get energy(): number {
    return this.data.energy;
  }

  /** Energy cap (regeneration and consumables clamp to this). */
  get maxEnergy(): number {
    return DEFAULT_ENERGY;
  }

  get floor(): number {
    return this.data.floor;
  }

  get difficulty(): number {
    return this.data.difficulty;
  }

  get unlockedDifficulty(): number {
    return this.data.unlockedDifficulty;
  }

  /** Final floor (surface) for the current difficulty tier. */
  get finalFloor(): number {
    return floorsForDifficulty(this.data.difficulty);
  }

  /** Reality coefficient of the current floor (0 = deep system, 1 = surface/Logos). */
  get reality(): number {
    return realityForFloor(this.data.floor, this.data.difficulty);
  }

  get position(): Position {
    return { ...this.data.position };
  }

  get currentMap(): GeneratedFloor {
    return cloneFloor(this.data.currentMap);
  }

  get inventory(): string[] {
    return [...this.data.inventory];
  }

  get awareness(): number {
    return awarenessFor(this.data);
  }

  get explored(): string[] {
    return [...this.data.explored];
  }

  get equipment(): Equipment {
    return cloneEquipment(this.data.equipment);
  }

  get floorItems(): FloorItem[] {
    return cloneFloorItems(this.data.floorItems);
  }

  get actors(): FloorActor[] {
    return cloneActors(this.data.actors);
  }

  get turnsOnFloor(): number {
    return this.data.turnsOnFloor;
  }

  get arrivals(): number {
    return this.data.arrivals;
  }

  get traps(): TrapPlacement[] {
    return cloneTraps(this.data.traps);
  }

  /** Traps the hero can see given the current `awareness` stat. */
  get detectedTraps(): TrapPlacement[] {
    return this.traps.filter((trap) => {
      const config = TRAPS[trap.trapId];
      return config !== undefined && isTrapDetected(config, this.awareness);
    });
  }

  get maxIntegrity(): number {
    return maxIntegrityFor(this.data);
  }

  get attack(): number {
    return baseAttackFor(this.data) + this.equipmentBonus('attackBonus');
  }

  get defence(): number {
    return baseDefenceFor(this.data) + this.equipmentBonus('defenceBonus');
  }

  get xp(): number {
    return this.data.xp;
  }

  get level(): number {
    return this.data.level;
  }

  get traitPoints(): number {
    return this.data.traitPoints;
  }

  get traitRanks(): Record<string, number> {
    return { ...this.data.traitRanks };
  }

  /**
   * Visibility of the hero to the world, derived from owned artifact costs.
   * `low` (isolation) dominates `high`; `normal` is the default.
   */
  get visibility(): Visibility {
    let result: Visibility = 'normal';
    for (const itemId of this.data.inventory) {
      const visibility = ITEMS[itemId]?.cost?.visibility;
      if (visibility === 'low') {
        return 'low';
      }
      if (visibility === 'high') {
        result = 'high';
      }
    }
    return result;
  }

  private equipmentBonus(field: 'attackBonus' | 'defenceBonus'): number {
    let bonus = 0;
    for (const itemId of [this.data.equipment.weapon, this.data.equipment.armor]) {
      if (!itemId) {
        continue;
      }
      bonus += ITEMS[itemId]?.effect[field] ?? 0;
    }
    return bonus;
  }

  isAlive(): boolean {
    return this.data.integrity > 0;
  }

  /**
   * Move by a delta; bounds/collision are checked by the caller (map layer).
   * Stepping onto an untriggered trap fires it and returns its effect.
   */
  move(dx: number, dy: number): TrapTrigger | null {
    this.data.position = {
      x: this.data.position.x + dx,
      y: this.data.position.y + dy,
    };
    this.data.turnsOnFloor += 1;
    const trigger = this.triggerTrapAt(this.data.position);
    this.tickArrivals();
    this.tickActors();
    return trigger;
  }

  /**
   * Lingering on an inhabited floor calls a monster (T4.4). Fires once per
   * floor after `monsterArrivalTurn` moves; `wild` floors already have monsters.
   */
  private tickArrivals(): void {
    if (this.data.currentMap.kind !== 'residential' || this.data.arrivals > 0) {
      return;
    }
    if (this.data.turnsOnFloor < monsterArrivalTurn(this.data.seed, this.data.floor)) {
      return;
    }
    const occupied: Position[] = [
      this.data.position,
      ...this.data.actors.map((actor) => actor.position),
    ];
    const spawn = spawnArrivingMonster({
      map: this.data.currentMap,
      seed: this.data.seed,
      floor: this.data.floor,
      turn: this.data.turnsOnFloor,
      occupied,
    });
    if (!spawn) {
      return;
    }
    this.data.actors.push(createFloorActor(spawn.id, spawn.position));
    this.data.arrivals += 1;
  }

  /** Living actor standing on `position`, if any. */
  actorAt(position: Position): FloorActor | null {
    const actor = this.data.actors.find(
      (candidate) =>
        candidate.hp > 0 &&
        candidate.position.x === position.x &&
        candidate.position.y === position.y,
    );
    return actor ? { ...actor, position: { ...actor.position } } : null;
  }

  /**
   * Bump-to-attack (T4.5): hit a hostile actor on the adjacent cell
   * `position + (dx, dy)`. Uses the shared damage formula, removes the actor on
   * death, then lets the rest of the floor take its turn. Returns null when the
   * cell is empty or holds a non-hostile (e.g. an NPC).
   */
  tryAttack(dx: number, dy: number): PlayerAttack | null {
    const target: Position = {
      x: this.data.position.x + dx,
      y: this.data.position.y + dy,
    };
    const index = this.data.actors.findIndex(
      (actor) => actor.hp > 0 && actor.position.x === target.x && actor.position.y === target.y,
    );
    if (index === -1) {
      return null;
    }
    const actor = this.data.actors[index];
    const config = ENTITIES[actor.id];
    if (!config || PLAYER.relations[config.faction] !== 'hostile') {
      return null;
    }
    const damage = computeDamage(this.attack, config.stats.defence);
    actor.hp = Math.max(0, actor.hp - damage);
    const killed = actor.hp <= 0;
    const outcome: PlayerAttack = {
      actorId: actor.id,
      damage,
      killed,
      position: { ...actor.position },
    };
    if (killed) {
      this.onActorDeath(actor);
      this.data.actors.splice(index, 1);
    }
    this.tickActors();
    return outcome;
  }

  /**
   * Rest for a turn to recover energy (the REST action). Returns the gained
   * energy, or null when energy is already full. Like a move, it advances the
   * floor: lingering can call a monster on an inhabited floor.
   */
  rest(): { energyGained: number } | null {
    if (this.data.energy >= this.maxEnergy) {
      return null;
    }
    const before = this.data.energy;
    this.data.energy = Math.min(this.maxEnergy, this.data.energy + REST_ENERGY_GAIN);
    this.data.turnsOnFloor += 1;
    this.tickArrivals();
    this.tickActors();
    return { energyGained: this.data.energy - before };
  }

  /**
   * Cast the «Воля» spell: spend energy to strike the nearest hostile actor
   * within vision range. Returns null when energy is short or no hostile is in
   * range. A kill drops loot and awards XP like a bump attack.
   */
  castSpell(): PlayerSpell | null {
    if (this.data.energy < SPELL_ENERGY_COST) {
      return null;
    }
    const target = this.nearestHostileInRange(visionRadius(this.awareness));
    if (!target) {
      return null;
    }
    const config = ENTITIES[target.actor.id];
    if (!config) {
      return null;
    }
    this.data.energy -= SPELL_ENERGY_COST;
    const damage = computeDamage(this.attack + SPELL_DAMAGE_BONUS, config.stats.defence);
    target.actor.hp = Math.max(0, target.actor.hp - damage);
    const killed = target.actor.hp <= 0;
    const outcome: PlayerSpell = {
      actorId: target.actor.id,
      damage,
      killed,
      position: { ...target.actor.position },
      energySpent: SPELL_ENERGY_COST,
    };
    if (killed) {
      this.onActorDeath(target.actor);
      this.data.actors.splice(target.index, 1);
    }
    this.tickActors();
    return outcome;
  }

  /** Nearest living hostile actor within `radius` (Manhattan), tie-broken by order. */
  private nearestHostileInRange(radius: number): { actor: FloorActor; index: number } | null {
    let best: { actor: FloorActor; index: number; dist: number } | null = null;
    for (let index = 0; index < this.data.actors.length; index++) {
      const actor = this.data.actors[index];
      if (actor.hp <= 0) {
        continue;
      }
      const config = ENTITIES[actor.id];
      if (!config || PLAYER.relations[config.faction] !== 'hostile') {
        continue;
      }
      const dist =
        Math.abs(actor.position.x - this.data.position.x) +
        Math.abs(actor.position.y - this.data.position.y);
      if (dist > radius) {
        continue;
      }
      if (!best || dist < best.dist) {
        best = { actor, index, dist };
      }
    }
    return best ? { actor: best.actor, index: best.index } : null;
  }

  /**
   * Swap places with a non-hostile actor (NPC / zen master) on `target` so the
   * hero can never be walled in by residents. Hostile actors still take a
   * bump-attack instead. Returns false when no swappable actor is there.
   */
  swapWithActor(target: Position): boolean {
    const actor = this.data.actors.find(
      (candidate) =>
        candidate.hp > 0 && candidate.position.x === target.x && candidate.position.y === target.y,
    );
    if (!actor) {
      return false;
    }
    const config = ENTITIES[actor.id];
    if (!config || PLAYER.relations[config.faction] === 'hostile') {
      return false;
    }
    const from = { ...this.data.position };
    actor.position = { ...from };
    this.data.position = { ...target };
    this.data.turnsOnFloor += 1;
    this.tickArrivals();
    this.tickActors();
    return true;
  }

  /**
   * Run one AI turn for every living actor (monsters + NPCs) through the shared
   * `AIBrain`, treating the hero as one more entity. Monsters hunt and strike
   * the hero and NPCs, NPCs fight back (emergent war), positions and hp are
   * written back to `FloorActor`s, and actors never share a cell. Deterministic
   * for a given seed/floor/turn.
   */
  private tickActors(): void {
    if (this.data.actors.length === 0) {
      return;
    }
    const map = this.data.currentMap;
    const rng = new SeededRandom(
      (this.data.seed + this.data.floor * ACTOR_TICK_SALT + this.data.turnsOnFloor) >>> 0,
    );

    const player = EntityFactory.createPlayer(this.data.position);
    player.stats.hp = this.data.integrity;
    player.stats.attack = this.attack;
    player.stats.defence = this.defence;

    const entities = this.data.actors.map((actor) => {
      const entity = EntityFactory.create(actor.id, actor.position);
      entity.stats.hp = actor.hp;
      return entity;
    });
    const world: Entity[] = [...entities, player];

    const occupied = new Set<string>([positionKey(this.data.position)]);
    for (const entity of entities) {
      occupied.add(positionKey(entity.position));
    }

    for (const entity of entities) {
      if (!entity.isAlive()) {
        continue;
      }
      const from = { ...entity.position };
      act(entity, world, { map, rng });
      this.reconcileActorMove(entity, from, occupied);
    }

    this.data.integrity = Math.max(0, player.stats.hp);
    const survivors: FloorActor[] = [];
    this.data.actors.forEach((actor, index) => {
      const next: FloorActor = {
        ...actor,
        position: { ...entities[index].position },
        hp: entities[index].stats.hp,
      };
      if (next.hp > 0) {
        survivors.push(next);
      } else {
        this.onActorDeath(next);
      }
    });
    this.data.actors = survivors;
  }

  /** Roll a dead actor's loot table and drop the item on its cell (T4.6). */
  private dropLoot(actor: FloorActor): string | null {
    const itemId = rollLoot(ENTITIES[actor.id]?.loot, {
      seed: this.data.seed,
      floor: this.data.floor,
      turn: this.data.turnsOnFloor,
      position: actor.position,
      id: actor.id,
    });
    if (itemId) {
      this.placeItem(itemId, actor.position);
    }
    return itemId;
  }

  /** Death hook: roll loot and award the monster's XP (T4.6/T4.7). */
  private onActorDeath(actor: FloorActor): void {
    this.dropLoot(actor);
    this.gainXp(ENTITIES[actor.id]?.xp ?? 0);
  }

  /** Grant XP, levelling up (and granting a trait point) while the threshold is met. */
  gainXp(amount: number): void {
    if (!(amount > 0)) {
      return;
    }
    this.data.xp += amount;
    while (this.data.xp >= xpForNextLevel(this.data.level)) {
      this.data.xp -= xpForNextLevel(this.data.level);
      this.data.level += 1;
      this.data.traitPoints += 1;
      this.data.integrity = Math.min(this.maxIntegrity, this.data.integrity + LEVEL_INTEGRITY_GAIN);
    }
  }

  /** Spend a trait point on `traitId` (once per rank up to its max, T4.7). */
  chooseTrait(traitId: string): boolean {
    const trait = TRAITS[traitId];
    if (!trait || this.data.traitPoints <= 0) {
      return false;
    }
    const current = this.data.traitRanks[traitId] ?? 0;
    if (current >= trait.maxRank) {
      return false;
    }
    this.data.traitRanks[traitId] = current + 1;
    this.data.traitPoints -= 1;
    const growth = trait.effect.maxIntegrity ?? 0;
    if (growth > 0) {
      this.data.integrity = Math.min(this.maxIntegrity, this.data.integrity + growth);
    }
    return true;
  }

  /** Keep an actor out of cells already taken (hero or another actor). */
  private reconcileActorMove(entity: Entity, from: Position, occupied: Set<string>): void {
    if (entity.position.x === from.x && entity.position.y === from.y) {
      return;
    }
    occupied.delete(positionKey(from));
    const target = positionKey(entity.position);
    if (occupied.has(target)) {
      entity.position = from;
      occupied.add(positionKey(from));
      return;
    }
    occupied.add(target);
  }

  /**
   * Interact with an NPC standing on `position` (T4.4). A one-shot: the NPC is
   * marked spent. An item interaction is refused when the hero cannot afford
   * its price — there are no free items: integrity must stay above zero, energy
   * must cover the price and a trade item must be in the bag.
   */
  interactWithNpc(position: Position): NpcInteractionResult | null {
    const actor = this.data.actors.find(
      (candidate) => candidate.position.x === position.x && candidate.position.y === position.y,
    );
    if (!actor || actor.interacted) {
      return null;
    }
    const interaction = ENTITIES[actor.id]?.interaction;
    if (!interaction) {
      return null;
    }
    if (interaction.kind === 'item') {
      if (!interaction.itemId) {
        return null;
      }
      const integrityCost = interaction.cost?.integrity ?? 0;
      const energyCost = interaction.cost?.energy ?? 0;
      const tradeItem = interaction.cost?.trade;
      if (integrityCost > 0 && this.data.integrity <= integrityCost) {
        return null;
      }
      if (energyCost > 0 && this.data.energy < energyCost) {
        return null;
      }
      if (tradeItem && !this.hasItem(tradeItem)) {
        return null;
      }
      if (integrityCost > 0) {
        this.data.integrity -= integrityCost;
      }
      if (energyCost > 0) {
        this.data.energy -= energyCost;
      }
      if (tradeItem) {
        this.removeOne(tradeItem);
      }
      actor.interacted = true;
      this.addToInventory(interaction.itemId);
      return {
        npcId: actor.id,
        kind: 'item',
        itemId: interaction.itemId,
        costPaid: integrityCost,
        energyPaid: energyCost,
        tradedItemId: tradeItem,
        lines: npcInteractionLines(actor.id, this.interactionKey(actor)),
      };
    }
    actor.interacted = true;
    return {
      npcId: actor.id,
      kind: 'dialogue',
      costPaid: 0,
      lines: npcInteractionLines(actor.id, this.interactionKey(actor)),
    };
  }

  /** Interact with an NPC on a cell adjacent to the hero, if any. */
  interactWithAdjacentNpc(): NpcInteractionResult | null {
    const neighbours: Position[] = [
      { x: this.data.position.x + 1, y: this.data.position.y },
      { x: this.data.position.x - 1, y: this.data.position.y },
      { x: this.data.position.x, y: this.data.position.y + 1 },
      { x: this.data.position.x, y: this.data.position.y - 1 },
    ];
    for (const cell of neighbours) {
      const result = this.interactWithNpc(cell);
      if (result) {
        return result;
      }
    }
    return null;
  }

  /** Deterministic key for picking a stable NPC line from its dialogue pool. */
  private interactionKey(actor: FloorActor): number {
    return (
      this.data.seed ^
      (this.data.floor * 977) ^
      (this.data.turnsOnFloor * 131) ^
      (actor.position.x * 31) ^
      (actor.position.y * 17)
    );
  }

  /** Fire the first untriggered trap at `position` (defaults to the hero's cell). */
  triggerTrapAt(position: Position = this.data.position): TrapTrigger | null {
    const placement = this.data.traps.find(
      (trap) => !trap.triggered && trap.position.x === position.x && trap.position.y === position.y,
    );
    if (!placement) {
      return null;
    }
    const config = TRAPS[placement.trapId];
    if (!config) {
      return null;
    }
    const trigger = resolveTrapTrigger(config, placement);
    if (!trigger) {
      return null;
    }
    placement.triggered = true;
    if (trigger.damage > 0) {
      this.takeDamage(trigger.damage);
    }
    if (trigger.energyDrain > 0) {
      this.data.energy = Math.max(0, this.data.energy - trigger.energyDrain);
    }
    return trigger;
  }

  /** Reduce integrity (HP); clamped at 0, non-positive amounts are ignored. */
  takeDamage(amount: number): void {
    if (amount <= 0) {
      return;
    }
    this.data.integrity = Math.max(0, this.data.integrity - amount);
  }

  addToInventory(itemId: string): void {
    this.data.inventory.push(itemId);
  }

  /** Gameplay alias for picking an item up off the floor. */
  pickUp(itemId: string): void {
    this.addToInventory(itemId);
  }

  /** Place an item on a floor cell (spawn/loot hook; T3.7 randomises placement). */
  placeItem(itemId: string, position: Position): void {
    this.data.floorItems.push({ itemId, position: { ...position } });
  }

  /** Place an untriggered trap on a floor cell (spawn hook; T3.6). */
  placeTrap(trapId: string, position: Position): void {
    this.data.traps.push({ trapId, position: { ...position }, triggered: false });
  }

  /** Pick up the first floor item at `position` (defaults to the player's cell). */
  pickUpFromFloor(position: Position = this.data.position): string | null {
    const index = this.data.floorItems.findIndex(
      (item) => item.position.x === position.x && item.position.y === position.y,
    );
    if (index === -1) {
      return null;
    }
    const [picked] = this.data.floorItems.splice(index, 1);
    this.data.inventory.push(picked.itemId);
    return picked.itemId;
  }

  /** Drop one item from the inventory onto the floor at `position` (hero's cell by default). */
  dropItem(itemId: string, position: Position = this.data.position): boolean {
    if (!this.hasItem(itemId)) {
      return false;
    }
    this.removeOne(itemId);
    this.placeItem(itemId, position);
    return true;
  }

  /** Use a consumable or a heal-bearing artifact: consume it and restore integrity/energy. */
  useItem(itemId: string): boolean {
    const config = ITEMS[itemId];
    if (!config || !this.hasItem(itemId)) {
      return false;
    }
    const isArtifact = config.kind === 'artifact';
    const baseHeal = config.effect.heal ?? 0;
    const energyRestore = config.effect.energyRestore ?? 0;
    const usable = config.kind === 'consumable' || (isArtifact && baseHeal > 0);
    if (!usable) {
      return false;
    }
    // Belief-heal artifacts decay with reality; an inert relic cannot be used.
    const heal = isArtifact ? Math.ceil(baseHeal * this.artifactPotency(itemId)) : baseHeal;
    if (isArtifact && heal <= 0) {
      return false;
    }
    this.removeOne(itemId);
    if (heal > 0) {
      this.data.integrity = Math.min(this.maxIntegrity, this.data.integrity + heal);
    }
    if (energyRestore > 0) {
      this.data.energy = Math.min(this.maxEnergy, this.data.energy + energyRestore);
    }
    return true;
  }

  /**
   * Potency of a belief-active artifact's effect/cost at the current reality
   * (1 = full at the epicentre, 0 = inert at the surface). Non-belief items
   * never decay.
   */
  private artifactPotency(itemId: string): number {
    const artifact = ARTIFACTS.find((candidate) => candidate.id === itemId);
    if (!artifact || !artifact.beliefActive) {
      return 1;
    }
    return beliefPotency(this.reality);
  }

  /** Apply the passive cost of every owned artifact (one turn tick). */
  applyArtifactCosts(): void {
    for (const itemId of this.data.inventory) {
      const cost = ITEMS[itemId]?.cost;
      if (!cost) {
        continue;
      }
      const potency = this.artifactPotency(itemId);
      if (potency <= 0) {
        continue;
      }
      if (cost.integrity_drain && cost.integrity_drain > 0) {
        this.takeDamage(Math.ceil(cost.integrity_drain * potency));
      }
      if (cost.energy_drain && cost.energy_drain > 0) {
        this.data.energy = Math.max(0, this.data.energy - Math.ceil(cost.energy_drain * potency));
      }
    }
  }

  /** Equip a weapon or armor from the inventory; any previous item returns to the bag. */
  equipItem(itemId: string): boolean {
    const config = ITEMS[itemId];
    if (!config || !this.hasItem(itemId)) {
      return false;
    }
    if (config.kind !== 'weapon' && config.kind !== 'armor') {
      return false;
    }
    const slot: keyof Equipment = config.kind;
    this.removeOne(itemId);
    const previous = this.data.equipment[slot];
    if (previous) {
      this.data.inventory.push(previous);
    }
    this.data.equipment[slot] = itemId;
    return true;
  }

  /**
   * Materialize (craft/upgrade) an item: spend integrity and consume the
   * recipe's sources (world rule R-6). Returns false when the taboo
   * preconditions fail — a dead hero cannot materialize, and nothing is
   * created from nothing (R-7).
   */
  materialize(recipeId: string): boolean {
    const recipe = RECIPES[recipeId];
    if (!recipe) {
      return false;
    }
    const result = materializeRecipe(recipe, {
      integrity: this.data.integrity,
      inventory: this.data.inventory,
      reality: this.reality,
    });
    if (!result.ok) {
      return false;
    }
    this.data.integrity -= result.integritySpent;
    for (const sourceId of result.consumed) {
      this.removeOne(sourceId);
    }
    this.addToInventory(recipe.produces);
    if (recipe.autoEquip) {
      this.equipItem(recipe.produces);
    }
    return true;
  }

  private hasItem(itemId: string): boolean {
    return this.data.inventory.includes(itemId);
  }

  private removeOne(itemId: string): void {
    const index = this.data.inventory.indexOf(itemId);
    if (index !== -1) {
      this.data.inventory.splice(index, 1);
    }
  }

  /** Mark all cells within `radius` of `position` as explored (fog memory). */
  revealAround(position: Position, radius: number): void {
    const seen = new Set(this.data.explored);
    for (const cell of visibleCells(this.data.currentMap, position, radius)) {
      if (seen.has(cell)) {
        continue;
      }
      seen.add(cell);
      this.data.explored.push(cell);
    }
  }

  /** Climb up one floor toward the surface and respawn at the new start. */
  ascend(): void {
    this.data.floor += 1;
    this.data.currentMap = DungeonGenerator.generate(this.data.seed, this.data.floor, {
      difficulty: this.data.difficulty,
    });
    this.data.floorItems = spawnFloorItems({
      map: this.data.currentMap,
      seed: this.data.seed,
      floor: this.data.floor,
    });
    this.data.actors = spawnActorsForFloor(this.data.currentMap, this.data.seed, this.data.floor);
    this.data.turnsOnFloor = 0;
    this.data.arrivals = 0;
    this.data.traps = [];
    this.data.position = { ...this.data.currentMap.start };
    this.data.explored = [];
    this.revealAround(this.data.position, visionRadius(this.data.awareness));
  }

  /** True on the surface floor of the current difficulty tier. */
  isFinalFloor(): boolean {
    return this.data.floor >= this.finalFloor;
  }

  /** True on the final ("true") difficulty tier. */
  isFinalDifficulty(): boolean {
    return this.data.difficulty >= FLOORS_PER_DIFFICULTY.length - 1;
  }

  /** Unlock the next difficulty tier without resetting the current run. */
  unlockNextDifficulty(): boolean {
    if (this.isFinalDifficulty()) {
      return false;
    }
    this.data.unlockedDifficulty = Math.max(this.data.unlockedDifficulty, this.data.difficulty + 1);
    return true;
  }

  /**
   * Unlock the next difficulty tier and start a fresh climb on it.
   * Returns false when already on the final tier.
   */
  beginNextDifficulty(): boolean {
    if (this.isFinalDifficulty()) {
      return false;
    }
    this.data.difficulty += 1;
    this.data.unlockedDifficulty = Math.max(this.data.unlockedDifficulty, this.data.difficulty);
    Object.assign(this.data, freshRun(this.data.seed, 1, this.data.difficulty));
    return true;
  }
}
