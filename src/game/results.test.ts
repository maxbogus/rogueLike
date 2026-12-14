import { describe, expect, it } from 'vitest';
import { GameState } from './GameState';
import { buildRunResult, formatRunResult, surfaceOutcome } from './results';

describe('surfaceOutcome', () => {
  it('just climbs before the final floor of a tier', () => {
    expect(surfaceOutcome(0, 1)).toBeNull();
    expect(surfaceOutcome(0, 6)).toBeNull();
  });

  it('completes a non-final tier on its surface', () => {
    expect(surfaceOutcome(0, 7)).toBe('completed');
    expect(surfaceOutcome(1, 53)).toBe('completed');
  });

  it('wins on the final tier surface', () => {
    expect(surfaceOutcome(2, 211)).toBe('won');
  });
});

describe('buildRunResult / formatRunResult', () => {
  it('maps run state into a result snapshot', () => {
    const state = GameState.createNew(3);
    state.addToInventory('sword');
    state.equipItem('sword');
    const data = state.toJSON();

    const result = buildRunResult(data, 'completed');
    expect(result.outcome).toBe('completed');
    expect(result.difficulty).toBe(0);
    expect(result.floor).toBe(1);
    expect(result.finalFloor).toBe(7);
    expect(result.integrity).toBe(data.integrity);
    expect(result.maxIntegrity).toBe(10);
    expect(result.inventory).not.toContain('sword');
    expect(result.equipment.weapon).toBe('sword');
  });

  it('formats a readable list of results', () => {
    const state = GameState.createNew(3);
    const result = buildRunResult(state.toJSON(), 'won');
    const lines = formatRunResult(result);
    const text = lines.join('\n');
    expect(lines[0]).toContain('Победа');
    expect(text).toContain('Сложность: 1 / 3');
    expect(text).toContain('Этаж: 1 / 7');
    expect(text).toContain('Целостность:');
  });

  it('mentions loss and completed outcomes', () => {
    const state = GameState.createNew(3);
    expect(formatRunResult(buildRunResult(state.toJSON(), 'lost'))[0]).toContain('Поражение');
    expect(formatRunResult(buildRunResult(state.toJSON(), 'completed'))[0]).toContain('пройден');
  });
});

describe('results revelations (T4.1d)', () => {
  it('shows the revelations granted by the cleared tier', () => {
    const result = buildRunResult(GameState.createNew(3, 2).toJSON(), 'won');
    const text = formatRunResult(result).join('\n');
    expect(text).toContain('Имя — Ты вспоминаешь своё имя.');
    expect(text).toContain('Система — Ты и есть система.');
  });

  it('shows no revelations on a lost run', () => {
    const result = buildRunResult(GameState.createNew(3).toJSON(), 'lost');
    expect(result.revelations).toEqual([]);
  });
});
