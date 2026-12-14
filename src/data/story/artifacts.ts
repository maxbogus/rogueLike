import type { ArtifactDef } from './types';

/**
 * Artifact catalog from the world-bible (`physics.md`: "Технологии").
 *
 * Levels 0-2 know no technology — only `memory_fragment` (the hero's own
 * shard of belief). From level 4 artifacts are solidified belief of earlier
 * generations: they work while believed and break when faith fades. From level
 * 7 some artifacts merely measure belief (observation, not magic).
 *
 * `echo_shard` mirrors the item of the same id in `data/items.ts` so the
 * catalog and the inventory agree on its passive cost.
 */
export const ARTIFACTS: ArtifactDef[] = [
  {
    id: 'memory_fragment',
    name: 'Фрагмент памяти',
    type: 'unknown',
    revealedAtLevel: 0,
    cost: {},
    beliefActive: true,
    description: 'Осколок веры; сюжетный предмет.',
  },
  {
    id: 'stone_anchor',
    name: 'Камень опоры',
    type: 'natural',
    revealedAtLevel: 1,
    cost: {},
    beliefActive: true,
    description: 'Первый предмет, удержанный верой: гладкий камень, который держит на месте.',
  },
  {
    id: 'echo_shard',
    name: 'Осколок эха',
    type: 'belief_solidified',
    revealedAtLevel: 4,
    cost: { integrity_drain: 1, energy_drain: 2, visibility: 'low' },
    beliefActive: true,
    description:
      'Затвердевшая вера прошлых поколений; работает, пока в неё верят, и давит на владельца.',
  },
  {
    id: 'decayed_relic',
    name: 'Затухший механизм',
    type: 'technology_decay',
    revealedAtLevel: 4,
    cost: {},
    beliefActive: false,
    description: 'Механизм, чья вера угасла, — больше не работает.',
  },
  {
    id: 'belief_lens',
    name: 'Линза веры',
    type: 'natural',
    revealedAtLevel: 7,
    cost: { visibility: 'high' },
    beliefActive: true,
    description: 'Инструмент наблюдения: показывает, насколько явление держится на вере.',
  },
];
