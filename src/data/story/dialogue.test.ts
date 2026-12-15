import { describe, expect, it } from 'vitest';
import { INTERMISSIONS, INTRO_LINES, NPC_DIALOGUES, NPC_ITEM_LINES, OUTRO_LINES } from './dialogue';

describe('story dialogue pools', () => {
  it('authors dialogue pools for every NPC', () => {
    for (const id of ['zen_master', 'commoner', 'strong_fonter', 'child', 'elder'] as const) {
      expect(NPC_DIALOGUES[id].length).toBeGreaterThan(0);
    }
  });

  it('authors item-gift lines for item-giving NPCs', () => {
    expect(NPC_ITEM_LINES.strong_fonter?.length).toBeGreaterThan(0);
    expect(NPC_ITEM_LINES.elder?.length).toBeGreaterThan(0);
  });

  it('authors intermissions for levels 0..7 and 9, never 8', () => {
    for (const level of [0, 1, 2, 3, 4, 5, 6, 7, 9]) {
      expect(INTERMISSIONS[level]?.length).toBeGreaterThan(0);
    }
    expect(INTERMISSIONS[8]).toBeUndefined();
  });

  it('authors intro and outro lines for every revelation', () => {
    expect(INTRO_LINES.length).toBeGreaterThan(0);
    for (const id of ['REV-1', 'REV-2', 'REV-3', 'REV-4'] as const) {
      expect(OUTRO_LINES[id].length).toBeGreaterThan(0);
    }
  });

  it('never leaks a literal REDACTED placeholder into narrative', () => {
    const all = [
      ...Object.values(NPC_DIALOGUES).flat(),
      ...Object.values(NPC_ITEM_LINES).flatMap((lines) => lines ?? []),
      ...Object.values(INTERMISSIONS).flat(),
      ...INTRO_LINES,
      ...Object.values(OUTRO_LINES).flat(),
    ];
    expect(all.some((line) => line.includes('REDACTED'))).toBe(false);
  });
});
