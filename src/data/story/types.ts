/**
 * Story data model — mirrors the `books/fiction-book` world-bible
 * (`books/common/knowledge/fiction`): nine world-revelation levels (floors),
 * four archetypes, memory fragments (M- and F- ids) and artifacts.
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

/** World-revelation level of the culmination, where the hero's name is revealed. */
export const CULMINATION_LEVEL = 9;

/** Placeholder shown instead of the hero's name before the culmination. */
export const REDACTED = 'REDACTED';

/** Fragment id format: `M-001` (memory) or `F-001` (skill/emotion). */
export const FRAGMENT_ID_PATTERN = /^[MF]-\d{3}$/;

export interface WorldRule {
  id: string;
  /** World level at which the rule is first revealed to the hero. */
  revealedAtLevel: number;
  text: string;
}

export interface WorldLevel {
  /** Floor number (1..9) — matches `DungeonGenerator.theme.floor`. */
  floor: number;
  /** World-revelation level (0..7 and 9) — matches `DungeonGenerator.theme.worldLevel`. */
  level: number;
  /** Level title from `world.md` / `metadata.yaml`. */
  title: string;
  tone: string;
  /** Rule ids the hero knows by this level (accumulates with depth). */
  rulesKnown: string[];
  /** Archetype ids the hero can recognise at this level. */
  archetypes: ArchetypeId[];
  /** Fragment ids the hero can experience at this level. */
  fragments: string[];
  /** Artifact ids the hero can encounter at this level. */
  artifacts: string[];
  /** True only for the culmination level where the hero's name is revealed. */
  culmination: boolean;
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

export interface Hero {
  id: 'protagonist';
  /** Name shown before the culmination. */
  codename: typeof REDACTED;
  /** True name; `null` while not yet authored (T4.1c). */
  name: string | null;
  /** Level at which the name is revealed (must equal `CULMINATION_LEVEL`). */
  nameRevealedAtLevel: number;
}

export interface Story {
  levels: WorldLevel[];
  rules: WorldRule[];
  archetypes: ArchetypeDef[];
  fragments: MemoryFragment[];
  artifacts: ArtifactDef[];
  hero: Hero;
}
