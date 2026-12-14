import { CULMINATION_LEVEL, REDACTED, type Hero } from './types';

/** The protagonist: decomposed CTO, name hidden until the culmination. */
export const HERO: Hero = {
  id: 'protagonist',
  codename: REDACTED,
  name: null,
  nameRevealedAtLevel: CULMINATION_LEVEL,
};

/** Name the hero presents at `level`: `REDACTED` until the culmination, true name after. */
export function heroNameAt(hero: Hero, level: number): string {
  if (level < hero.nameRevealedAtLevel) {
    return hero.codename;
  }
  return hero.name ?? hero.codename;
}
