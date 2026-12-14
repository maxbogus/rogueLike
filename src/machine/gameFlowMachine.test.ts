import { createActor } from 'xstate';
import { describe, expect, it, vi } from 'vitest';
import { GameState } from '../game/GameState';
import { gameFlowMachine } from './gameFlowMachine';

describe('gameFlowMachine transitions', () => {
  it('starts in the menu', () => {
    const actor = createActor(gameFlowMachine).start();
    expect(actor.getSnapshot().value).toBe('menu');
  });

  it('runs menu -> story -> game on START then CONTINUE', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'START' });
    expect(actor.getSnapshot().value).toBe('story');
    actor.send({ type: 'CONTINUE' });
    expect(actor.getSnapshot().value).toBe('game');
  });

  it('runs game -> results on WIN', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'START' });
    actor.send({ type: 'CONTINUE' });
    actor.send({ type: 'WIN' });
    expect(actor.getSnapshot().value).toBe('results');
    expect(actor.getSnapshot().context.outcome).toBe('won');
  });

  it('opens a dialogue from the story and continues to the game', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'START' });
    actor.send({ type: 'DIALOGUE' });
    expect(actor.getSnapshot().value).toBe('dialogue');
    actor.send({ type: 'CONTINUE' });
    expect(actor.getSnapshot().value).toBe('game');
  });

  it('opens a dialogue from the game', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'START' });
    actor.send({ type: 'CONTINUE' });
    actor.send({ type: 'DIALOGUE' });
    expect(actor.getSnapshot().value).toBe('dialogue');
  });

  it('marks a loss on LOSE', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'START' });
    actor.send({ type: 'CONTINUE' });
    actor.send({ type: 'LOSE' });
    expect(actor.getSnapshot().value).toBe('results');
    expect(actor.getSnapshot().context.outcome).toBe('lost');
  });

  it('retries from results back to game and clears the outcome', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'START' });
    actor.send({ type: 'CONTINUE' });
    actor.send({ type: 'LOSE' });
    actor.send({ type: 'RETRY' });
    expect(actor.getSnapshot().value).toBe('game');
    expect(actor.getSnapshot().context.outcome).toBeNull();
  });

  it('returns to the menu via TO_MENU', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'START' });
    actor.send({ type: 'CONTINUE' });
    actor.send({ type: 'WIN' });
    actor.send({ type: 'TO_MENU' });
    expect(actor.getSnapshot().value).toBe('menu');
    expect(actor.getSnapshot().context.outcome).toBeNull();
  });

  it('returns to the menu from the story screen via TO_MENU', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'START' });
    expect(actor.getSnapshot().value).toBe('story');
    actor.send({ type: 'TO_MENU' });
    expect(actor.getSnapshot().value).toBe('menu');
  });

  it('stores the game state passed on START and resets outcome', () => {
    const actor = createActor(gameFlowMachine).start();
    const gameState = GameState.createNew(5);
    actor.send({ type: 'START', gameState });

    expect(actor.getSnapshot().context.gameState).toBe(gameState);
    expect(actor.getSnapshot().context.outcome).toBeNull();
  });

  it('ignores events that are not handled in the current state', () => {
    const actor = createActor(gameFlowMachine).start();
    actor.send({ type: 'WIN' });
    expect(actor.getSnapshot().value).toBe('menu');
  });
});

describe('gameFlowMachine side effects', () => {
  it('does not touch localStorage', () => {
    const globalStore = globalThis as unknown as { localStorage?: unknown };
    const original = globalStore.localStorage;
    const setItem = vi.fn();
    const getItem = vi.fn();
    const removeItem = vi.fn();
    globalStore.localStorage = { setItem, getItem, removeItem };

    try {
      const actor = createActor(gameFlowMachine).start();
      actor.send({ type: 'START' });
      actor.send({ type: 'CONTINUE' });
      actor.send({ type: 'WIN' });
      actor.send({ type: 'TO_MENU' });

      expect(setItem).not.toHaveBeenCalled();
      expect(getItem).not.toHaveBeenCalled();
      expect(removeItem).not.toHaveBeenCalled();
    } finally {
      globalStore.localStorage = original;
    }
  });
});
