import type { DifficultyTier, Revelation } from './types';

/**
 * Difficulty tiers (climb playthroughs): each unlocks after clearing the
 * previous one, the floor count is prime, and the last tier is the "true" run.
 */
export const DIFFICULTY_TIERS: DifficultyTier[] = [
  { tier: 0, floors: 7, revelations: ['REV-2'], isFinal: false },
  { tier: 1, floors: 53, revelations: ['REV-3'], isFinal: false },
  { tier: 2, floors: 211, revelations: ['REV-1', 'REV-4'], isFinal: true },
];

/** Floor counts per difficulty tier (all prime): 7 -> 53 -> 211. */
export const FLOORS_PER_DIFFICULTY: number[] = DIFFICULTY_TIERS.map((tier) => tier.floors);

/**
 * Insights revealed by clearing a tier, in reveal order (tier ascending).
 * Each revelation matches the world depth reachable on its tier: tier 0
 * (worldLevel <= 2) -> «Пространство», tier 1 (<= 5) -> «Враги», tier 2
 * (all 9) -> «Имя» (worldLevel 9) and «Система» (T4.1d).
 */
export const REVELATIONS: Revelation[] = [
  {
    id: 'REV-2',
    revealedAtTier: 0,
    title: 'Пространство',
    text: 'Ты понимаешь, что это за пространство.',
  },
  { id: 'REV-3', revealedAtTier: 1, title: 'Враги', text: 'Ты понимаешь, что за враги.' },
  { id: 'REV-1', revealedAtTier: 2, title: 'Имя', text: 'Ты вспоминаешь своё имя.' },
  { id: 'REV-4', revealedAtTier: 2, title: 'Система', text: 'Ты и есть система.' },
];

/** Revelations granted by clearing `tier` (out-of-range tiers clamp to the ends). */
export function revelationsForTier(tier: number): Revelation[] {
  const index = Math.max(0, Math.min(DIFFICULTY_TIERS.length - 1, Math.floor(tier)));
  return DIFFICULTY_TIERS[index].revelations
    .map((id) => REVELATIONS.find((revelation) => revelation.id === id))
    .filter((revelation): revelation is Revelation => revelation !== undefined);
}

/** True for integers >= 2 with no divisors other than 1 and themselves. */
export function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) {
    return false;
  }
  for (let d = 2; d * d <= n; d++) {
    if (n % d === 0) {
      return false;
    }
  }
  return true;
}

/** Floor count for a difficulty tier; out-of-range tiers clamp to the ends. */
export function floorsForDifficulty(tier: number): number {
  const index = Math.max(0, Math.min(DIFFICULTY_TIERS.length - 1, Math.floor(tier)));
  return DIFFICULTY_TIERS[index].floors;
}
