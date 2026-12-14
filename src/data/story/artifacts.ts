import type { ArtifactDef } from './types';

/**
 * Artifact catalog. The world-bible catalog is initially empty
 * (`artifacts/_index.md`); `memory_fragment` is the one already carried by the
 * protagonist (`PLAYER.startingInventory`). T4.1c enriches this list.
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
];
