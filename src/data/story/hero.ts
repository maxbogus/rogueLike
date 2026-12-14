import { REDACTED, type Hero } from './types';

/** The protagonist: decomposed CTO, name revealed after the first climb. */
export const HERO: Hero = {
  id: 'protagonist',
  codename: REDACTED,
  name: null,
  nameRevealedAtTier: 0,
};

/** Name the hero presents during `tier`: hidden until the name tier is cleared. */
export function heroNameAt(hero: Hero, tier: number): string {
  if (tier <= hero.nameRevealedAtTier) {
    return hero.codename;
  }
  return hero.name ?? hero.codename;
}
