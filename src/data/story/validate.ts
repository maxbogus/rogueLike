import { STORY } from './story';
import {
  CULMINATION_LEVEL,
  FRAGMENT_ID_PATTERN,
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

/** The story must have 9 strictly-ordered levels; the culmination is the last. */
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
  const culminations = levels.filter((level) => level.culmination);
  if (culminations.length !== 1) {
    errors.push(`expected exactly one culmination level, got ${culminations.length}`);
    return errors;
  }
  const culmination = culminations[0];
  if (culmination !== levels[levels.length - 1]) {
    errors.push('culmination must be the last world level');
  }
  if (culmination.level !== CULMINATION_LEVEL) {
    errors.push(`culmination level must be ${CULMINATION_LEVEL}, got ${culmination.level}`);
  }
  return errors;
}

/** Rules must not be known before their level, must accumulate, and be disclosed on time. */
function validateRules(story: Story): string[] {
  const errors: string[] = [];
  const ruleById = new Map(story.rules.map((rule) => [rule.id, rule]));

  for (const rule of story.rules) {
    if (rule.revealedAtLevel < 0 || rule.revealedAtLevel > CULMINATION_LEVEL) {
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
    if (archetype.revealedAtLevel < 0 || archetype.revealedAtLevel > CULMINATION_LEVEL) {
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
  if (fragment.revealedAtLevel < 0 || fragment.revealedAtLevel > CULMINATION_LEVEL) {
    errors.push(
      `fragment '${fragment.id}': revealedAtLevel ${fragment.revealedAtLevel} out of range`,
    );
  }
  if (
    fragment.kind === 'memory' &&
    fragment.confirmedAtLevel !== null &&
    fragment.confirmedAtLevel < CULMINATION_LEVEL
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
    if (artifact.revealedAtLevel < 0 || artifact.revealedAtLevel > CULMINATION_LEVEL) {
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

/** The name is hidden until the culmination and never leaks into earlier levels. */
function validateHeroName(story: Story): string[] {
  const errors: string[] = [];
  const { hero } = story;
  if (hero.nameRevealedAtLevel !== CULMINATION_LEVEL) {
    errors.push(
      `hero.nameRevealedAtLevel must be ${CULMINATION_LEVEL}, got ${hero.nameRevealedAtLevel}`,
    );
  }
  const culmination = story.levels.find((level) => level.culmination);
  if (culmination && culmination.level !== hero.nameRevealedAtLevel) {
    errors.push(
      `hero name reveal level ${hero.nameRevealedAtLevel} must match culmination level ${culmination.level}`,
    );
  }
  const secret = hero.name;
  if (!secret || secret === hero.codename) {
    return errors;
  }
  const fragmentById = new Map(story.fragments.map((fragment) => [fragment.id, fragment]));
  const artifactById = new Map(story.artifacts.map((artifact) => [artifact.id, artifact]));
  for (const level of story.levels) {
    if (level.level >= hero.nameRevealedAtLevel) {
      continue;
    }
    const texts: string[] = [level.title, level.tone];
    for (const id of level.fragments) {
      const text = fragmentById.get(id)?.text;
      if (text) texts.push(text);
    }
    for (const id of level.artifacts) {
      const artifact = artifactById.get(id);
      if (artifact) texts.push(artifact.name, artifact.description);
    }
    if (texts.some((text) => text.includes(secret))) {
      errors.push(
        `hero name leaks at level ${level.level} (before culmination ${CULMINATION_LEVEL})`,
      );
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
    ...validateHeroName(story),
  ];
  return { ok: errors.length === 0, errors };
}
