import { REDACTED, type Hero } from './types';

/**
 * The protagonist: decomposed CTO. The name is revealed on the tier where the
 * «Имя» world level (worldLevel 9) becomes reachable — tier 2 (T4.1d).
 */
export const HERO: Hero = {
  id: 'protagonist',
  codename: REDACTED,
  name: null,
  nameRevealedAtTier: 2,
};

/** Name the hero presents during `tier`: hidden before the name tier, revealed from it. */
export function heroNameAt(hero: Hero, tier: number): string {
  if (tier < hero.nameRevealedAtTier) {
    return hero.codename;
  }
  return hero.name ?? hero.codename;
}
