import { describe, expect, it } from 'vitest';
import { TRAITS } from '../data/traits';
import { GameState } from './GameState';
import { xpForNextLevel } from './progression';
import { buildTraitsView, traitEffectText } from './traitsView';

describe('traitsView', () => {
  it('formats a trait effect multiplied by its ranks', () => {
    expect(traitEffectText(TRAITS.skeptic, 1)).toBe('+2 макс. целостности');
    expect(traitEffectText(TRAITS.skeptic, 2)).toBe('+4 макс. целостности');
    expect(traitEffectText(TRAITS.escalator, 3)).toBe('+3 атаки');
  });

  it('lists every trait with its rank, current effect and next-rank gain', () => {
    const state = GameState.createNew(1);
    state.gainXp(xpForNextLevel(0));
    state.gainXp(xpForNextLevel(1));
    state.chooseTrait('escalator');

    const view = buildTraitsView(state);
    const escalator = view.entries.find((entry) => entry.id === 'escalator');
    expect(escalator?.rank).toBe(1);
    expect(escalator?.owned).toBe(true);
    expect(escalator?.perRank).toBe('+1 атаки');
    expect(escalator?.current).toBe('+1 атаки');
    expect(escalator?.nextRank).toBe('+1 атаки');

    const skeptic = view.entries.find((entry) => entry.id === 'skeptic');
    expect(skeptic?.rank).toBe(0);
    expect(skeptic?.owned).toBe(false);
    expect(skeptic?.available).toBe(true);
  });

  it('disables selection without points and hides the next rank at max', () => {
    const fresh = GameState.createNew(1);
    expect(buildTraitsView(fresh).entries.every((entry) => !entry.available)).toBe(true);

    const maxed = GameState.createNew(1);
    maxed.gainXp(xpForNextLevel(0));
    maxed.gainXp(xpForNextLevel(1));
    maxed.gainXp(xpForNextLevel(2));
    for (let i = 0; i < 3; i++) {
      maxed.chooseTrait('escalator');
    }
    const escalator = buildTraitsView(maxed).entries.find((entry) => entry.id === 'escalator');
    expect(escalator?.rank).toBe(3);
    expect(escalator?.nextRank).toBeNull();
    expect(escalator?.available).toBe(false);
  });
});
