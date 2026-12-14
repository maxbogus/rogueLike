/**
 * Story data model — the ascent meta-progression plus the `books/fiction-book`
 * world-bible: difficulty tiers (prime floor counts), per-run revelations, a
 * world-level theme cycle, four archetypes, fragments (M- and F- ids) and
 * artifacts.
 *
 * Domain rule: no Phaser imports; validated in the node environment.
 */

export type ArchetypeId = 'escalator' | 'appropriator' | 'skeptic' | 'zen_master';
export const VALID_ARCHETYPE_IDS: ReadonlySet<ArchetypeId> = new Set<ArchetypeId>([
  'escalator',
  'appropriator',
  'skeptic',
  'zen_master',
]);

export type FragmentKind = 'skill' | 'emotion' | 'memory';
export const VALID_FRAGMENT_KINDS: ReadonlySet<FragmentKind> = new Set<FragmentKind>([
  'skill',
  'emotion',
  'memory',
]);

export type ArtifactType = 'belief_solidified' | 'technology_decay' | 'natural' | 'unknown';
export const VALID_ARTIFACT_TYPES: ReadonlySet<ArtifactType> = new Set<ArtifactType>([
  'belief_solidified',
  'technology_decay',
  'natural',
  'unknown',
]);

/** Highest world-revelation level of the theme cycle. */
export const MAX_WORLD_LEVEL = 9;

/** Placeholder shown instead of the hero's name before the first revelation. */
export const REDACTED = 'REDACTED';

/** Fragment id format: `M-001` (memory) or `F-001` (skill/emotion). */
export const FRAGMENT_ID_PATTERN = /^[MF]-\d{3}$/;

export interface WorldRule {
  id: string;
  /** World level at which the rule is first revealed to the hero. */
  revealedAtLevel: number;
  text: string;
}

/** One step of the world-level theme cycle (floors repeat this cycle). */
export interface WorldLevel {
  /** Position in the theme cycle (1..9) — matches `DungeonGenerator.theme.floor`. */
  floor: number;
  /** World-revelation level id (0..7 and 9) — matches `DungeonGenerator.theme.worldLevel`. */
  level: number;
  /** Level title from `world.md` / `metadata.yaml`. */
  title: string;
  /** What the hero sees/learns at this level (narrative text from `world.md`). */
  description: string;
  tone: string;
  /** Rule ids the hero knows by this level (accumulates with depth). */
  rulesKnown: string[];
  /** Archetype ids the hero can recognise at this level. */
  archetypes: ArchetypeId[];
  /** Fragment ids the hero can experience at this level. */
  fragments: string[];
  /** Artifact ids the hero can encounter at this level. */
  artifacts: string[];
}

export interface ArchetypeDef {
  id: ArchetypeId;
  name: string;
  behavior: string;
  fon: string;
  risk: string;
  /** Level at which the hero can first recognise this archetype. */
  revealedAtLevel: number;
}

export interface MemoryFragment {
  id: string;
  kind: FragmentKind;
  text: string;
  /** Level at which the hero can experience the fragment. */
  revealedAtLevel: number;
  /** Level at which it is confirmed as truly his; memories cannot be confirmed pre-culmination. */
  confirmedAtLevel: number | null;
}

export interface ArtifactCost {
  integrity_drain?: number;
  energy_drain?: number;
  visibility?: 'low' | 'normal' | 'high';
}

export interface ArtifactDef {
  id: string;
  name: string;
  type: ArtifactType;
  /** Level at which the hero can first encounter the artifact. */
  revealedAtLevel: number;
  /** Passive cost of ownership (always active). */
  cost: ArtifactCost;
  /** Belief in the artifact is still active (it works until the faith fades). */
  beliefActive: boolean;
  description: string;
}

/** A big story insight granted by completing a difficulty tier. */
export interface Revelation {
  id: string;
  /** Difficulty tier (0-based) whose completion grants this insight. */
  revealedAtTier: number;
  title: string;
  text: string;
}

/** A playthrough tier: a prime number of floors, unlocked sequentially. */
export interface DifficultyTier {
  /** 0-based tier index (0 = the first climb). */
  tier: number;
  /** Number of floors to climb to reach the surface (must be prime). */
  floors: number;
  /** Revelation ids granted by completing this tier. */
  revelations: string[];
  /** True only for the final, "true" climb. */
  isFinal: boolean;
}

export interface Hero {
  id: 'protagonist';
  /** Name shown before the first revelation. */
  codename: typeof REDACTED;
  /** True name; `null` while not yet authored (T4.1c). */
  name: string | null;
  /** Difficulty tier at which the name is revealed (the tier where «Имя» is reachable). */
  nameRevealedAtTier: number;
}

export interface Story {
  levels: WorldLevel[];
  rules: WorldRule[];
  archetypes: ArchetypeDef[];
  fragments: MemoryFragment[];
  artifacts: ArtifactDef[];
  hero: Hero;
  tiers: DifficultyTier[];
  revelations: Revelation[];
}
