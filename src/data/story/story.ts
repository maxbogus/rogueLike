import { ARTIFACTS } from './artifacts';
import { ARCHETYPES } from './archetypes';
import { FRAGMENTS } from './fragments';
import { HERO } from './hero';
import { DIFFICULTY_TIERS, REVELATIONS } from './tiers';
import type { Story } from './types';
import { WORLD_LEVELS, WORLD_RULES } from './worldLevels';

/** Aggregate story model wired from the individual registries. */
export const STORY: Story = {
  levels: WORLD_LEVELS,
  rules: WORLD_RULES,
  archetypes: ARCHETYPES,
  fragments: FRAGMENTS,
  artifacts: ARTIFACTS,
  hero: HERO,
  tiers: DIFFICULTY_TIERS,
  revelations: REVELATIONS,
};
