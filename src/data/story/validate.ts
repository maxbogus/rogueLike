import { STORY } from './story';
import { isPrime } from './tiers';
import {
  FRAGMENT_ID_PATTERN,
  MAX_WORLD_LEVEL,
  VALID_ARCHETYPE_IDS,
  VALID_ARTIFACT_TYPES,
  type MemoryFragment,
  type Story,
} from './types';

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

const TOTAL_LEVELS = 9;

/** Nine ordered theme levels (the floor theme cycle). */
function validateLevels(story: Story): string[] {
  const errors: string[] = [];
  const { levels } = story;
  if (levels.length !== TOTAL_LEVELS) {
    errors.push(`expected ${TOTAL_LEVELS} world levels, got ${levels.length}`);
  }
  if (levels.length > 0 && levels[0].floor !== 1) {
    errors.push(`first floor must be 1, got ${levels[0].floor}`);
  }
  for (let i = 1; i < levels.length; i++) {
    const prev = levels[i - 1];
    const current = levels[i];
    if (current.floor <= prev.floor) {
      errors.push(`level ${current.level}: floor ${current.floor} must exceed ${prev.floor}`);
    }
    if (current.level <= prev.level) {
      errors.push(`level ${current.level}: must increase after level ${prev.level}`);
    }
  }
  return errors;
}

/** Rules must not be known before their level, must accumulate, and be disclosed on time. */
function validateRules(story: Story): string[] {
  const errors: string[] = [];
  const ruleById = new Map(story.rules.map((rule) => [rule.id, rule]));
  for (const rule of story.rules) {
    if (rule.revealedAtLevel < 0 || rule.revealedAtLevel > MAX_WORLD_LEVEL) {
      errors.push(`rule ${rule.id}: revealedAtLevel ${rule.revealedAtLevel} out of range`);
    }
  }
  const first = story.levels[0];
  if (first && first.rulesKnown.length > 0) {
    errors.push(`level ${first.level}: no rules may be known at level 0`);
  }
  for (const level of story.levels) {
    for (const ruleId of level.rulesKnown) {
      const rule = ruleById.get(ruleId);
      if (!rule) {
        errors.push(`level ${level.level}: unknown rule '${ruleId}'`);
        continue;
      }
      if (rule.revealedAtLevel > level.level) {
        errors.push(
          `level ${level.level}: rule ${ruleId} is revealed early (unlocked at level ${rule.revealedAtLevel})`,
        );
      }
    }
  }
  for (const rule of story.rules) {
    const atLevel = story.levels.find((level) => level.level === rule.revealedAtLevel);
    if (!atLevel || !atLevel.rulesKnown.includes(rule.id)) {
      errors.push(`rule ${rule.id}: not disclosed at its level ${rule.revealedAtLevel}`);
    }
  }
  for (let i = 1; i < story.levels.length; i++) {
    const prev = story.levels[i - 1];
    const current = story.levels[i];
    for (const ruleId of prev.rulesKnown) {
      if (!current.rulesKnown.includes(ruleId)) {
        errors.push(`level ${current.level}: dropped known rule ${ruleId}`);
      }
    }
  }
  return errors;
}

function validateArchetypes(story: Story): string[] {
  const errors: string[] = [];
  const archetypeById = new Map(story.archetypes.map((archetype) => [archetype.id, archetype]));
  for (const archetype of story.archetypes) {
    if (!VALID_ARCHETYPE_IDS.has(archetype.id)) {
      errors.push(`archetype '${archetype.id}': invalid id`);
    }
    if (archetype.revealedAtLevel < 0 || archetype.revealedAtLevel > MAX_WORLD_LEVEL) {
      errors.push(
        `archetype '${archetype.id}': revealedAtLevel ${archetype.revealedAtLevel} out of range`,
      );
    }
  }
  for (const id of VALID_ARCHETYPE_IDS) {
    if (!archetypeById.has(id)) {
      errors.push(`archetype '${id}': missing from registry`);
    }
  }
  for (const level of story.levels) {
    for (const id of level.archetypes) {
      const archetype = archetypeById.get(id);
      if (!archetype) {
        errors.push(`level ${level.level}: unknown archetype '${id}'`);
        continue;
      }
      if (archetype.revealedAtLevel > level.level) {
        errors.push(
          `level ${level.level}: archetype '${id}' is revealed early (unlocked at level ${archetype.revealedAtLevel})`,
        );
      }
    }
  }
  return errors;
}

function checkFragmentDef(fragment: MemoryFragment): string[] {
  const errors: string[] = [];
  if (!FRAGMENT_ID_PATTERN.test(fragment.id)) {
    errors.push(`fragment '${fragment.id}': id must match M-NNN or F-NNN`);
  }
  const isMemory = fragment.id.startsWith('M-');
  if (isMemory && fragment.kind !== 'memory') {
    errors.push(`fragment '${fragment.id}': M-* must have kind 'memory'`);
  }
  if (!isMemory && fragment.kind === 'memory') {
    errors.push(`fragment '${fragment.id}': F-* must be a skill or emotion`);
  }
  if (fragment.revealedAtLevel < 0 || fragment.revealedAtLevel > MAX_WORLD_LEVEL) {
    errors.push(
      `fragment '${fragment.id}': revealedAtLevel ${fragment.revealedAtLevel} out of range`,
    );
  }
  if (
    fragment.kind === 'memory' &&
    fragment.confirmedAtLevel !== null &&
    fragment.confirmedAtLevel < MAX_WORLD_LEVEL
  ) {
    errors.push(
      `fragment '${fragment.id}': memory confirmed at level ${fragment.confirmedAtLevel} before culmination`,
    );
  }
  return errors;
}

function validateFragments(story: Story): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const fragmentById = new Map<string, MemoryFragment>();
  for (const fragment of story.fragments) {
    if (seen.has(fragment.id)) {
      errors.push(`fragment '${fragment.id}': duplicate id`);
    }
    seen.add(fragment.id);
    fragmentById.set(fragment.id, fragment);
    errors.push(...checkFragmentDef(fragment));
  }
  for (const level of story.levels) {
    for (const id of level.fragments) {
      const fragment = fragmentById.get(id);
      if (!fragment) {
        errors.push(`level ${level.level}: unknown fragment '${id}'`);
        continue;
      }
      if (fragment.revealedAtLevel > level.level) {
        errors.push(
          `level ${level.level}: fragment '${id}' is revealed early (unlocked at level ${fragment.revealedAtLevel})`,
        );
      }
    }
  }
  return errors;
}

function validateArtifacts(story: Story): string[] {
  const errors: string[] = [];
  const artifactById = new Map(story.artifacts.map((artifact) => [artifact.id, artifact]));
  const seen = new Set<string>();
  for (const artifact of story.artifacts) {
    if (seen.has(artifact.id)) {
      errors.push(`artifact '${artifact.id}': duplicate id`);
    }
    seen.add(artifact.id);
    if (!VALID_ARTIFACT_TYPES.has(artifact.type)) {
      errors.push(`artifact '${artifact.id}': invalid type '${artifact.type}'`);
    }
    if (artifact.revealedAtLevel < 0 || artifact.revealedAtLevel > MAX_WORLD_LEVEL) {
      errors.push(
        `artifact '${artifact.id}': revealedAtLevel ${artifact.revealedAtLevel} out of range`,
      );
    }
  }
  for (const level of story.levels) {
    for (const id of level.artifacts) {
      const artifact = artifactById.get(id);
      if (!artifact) {
        errors.push(`level ${level.level}: unknown artifact '${id}'`);
        continue;
      }
      if (artifact.revealedAtLevel > level.level) {
        errors.push(
          `level ${level.level}: artifact '${id}' is revealed early (unlocked at level ${artifact.revealedAtLevel})`,
        );
      }
    }
  }
  return errors;
}

/** Difficulty tiers: sequential, prime floor counts, one final tier, gated revelations. */
function validateTiers(story: Story): string[] {
  const errors: string[] = [];
  const { tiers, revelations } = story;
  if (tiers.length === 0) {
    errors.push('expected at least one difficulty tier');
    return errors;
  }
  const revelationById = new Map(revelations.map((rev) => [rev.id, rev]));
  const claimed = new Set<string>();
  tiers.forEach((tier, index) => {
    if (tier.tier !== index) {
      errors.push(`tier ${tier.tier}: index must be ${index}`);
    }
    if (!isPrime(tier.floors)) {
      errors.push(`tier ${tier.tier}: floors ${tier.floors} must be prime`);
    }
    if (tier.revelations.length === 0) {
      errors.push(`tier ${tier.tier}: must grant at least one revelation`);
    }
    for (const revId of tier.revelations) {
      const revelation = revelationById.get(revId);
      if (!revelation) {
        errors.push(`tier ${tier.tier}: unknown revelation '${revId}'`);
        continue;
      }
      if (claimed.has(revId)) {
        errors.push(`revelation '${revId}': granted by more than one tier`);
      }
      claimed.add(revId);
      if (revelation.revealedAtTier !== tier.tier) {
        errors.push(
          `revelation '${revId}': revealedAtTier ${revelation.revealedAtTier} must match tier ${tier.tier}`,
        );
      }
    }
  });
  const finals = tiers.filter((tier) => tier.isFinal);
  if (finals.length !== 1) {
    errors.push(`expected exactly one final tier, got ${finals.length}`);
  } else if (finals[0] !== tiers[tiers.length - 1]) {
    errors.push('final tier must be the last difficulty tier');
  }
  for (const revelation of revelations) {
    if (revelation.revealedAtTier < 0 || revelation.revealedAtTier >= tiers.length) {
      errors.push(`revelation '${revelation.id}': revealedAtTier out of range`);
    }
    if (!claimed.has(revelation.id)) {
      errors.push(`revelation '${revelation.id}': not granted by any tier`);
    }
  }
  return errors;
}

/** The name is hidden until its tier; it must never leak into earlier text. */
function validateHeroName(story: Story): string[] {
  const errors: string[] = [];
  const { hero } = story;
  if (hero.nameRevealedAtTier < 0 || hero.nameRevealedAtTier >= story.tiers.length) {
    errors.push(`hero.nameRevealedAtTier ${hero.nameRevealedAtTier} out of range`);
  }
  const secret = hero.name;
  if (!secret || secret === hero.codename) {
    return errors;
  }
  const fragmentById = new Map(story.fragments.map((fragment) => [fragment.id, fragment]));
  const artifactById = new Map(story.artifacts.map((artifact) => [artifact.id, artifact]));
  for (const level of story.levels) {
    const texts: string[] = [level.title, level.description, level.tone];
    for (const id of level.fragments) {
      const text = fragmentById.get(id)?.text;
      if (text) texts.push(text);
    }
    for (const id of level.artifacts) {
      const artifact = artifactById.get(id);
      if (artifact) texts.push(artifact.name, artifact.description);
    }
    if (texts.some((text) => text.includes(secret))) {
      errors.push(`hero name leaks into world level ${level.level}`);
    }
  }
  for (const revelation of story.revelations) {
    if (revelation.revealedAtTier < hero.nameRevealedAtTier) {
      if (revelation.title.includes(secret) || revelation.text.includes(secret)) {
        errors.push(`hero name leaks into revelation '${revelation.id}' before its tier`);
      }
    }
  }
  return errors;
}

/** Validate the story model; returns human-readable errors (empty = ok). */
export function validateStory(story: Story = STORY): ValidationResult {
  const errors = [
    ...validateLevels(story),
    ...validateRules(story),
    ...validateArchetypes(story),
    ...validateFragments(story),
    ...validateArtifacts(story),
    ...validateTiers(story),
    ...validateHeroName(story),
  ];
  return { ok: errors.length === 0, errors };
}
