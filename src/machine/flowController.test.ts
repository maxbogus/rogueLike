import { describe, expect, it } from 'vitest';
import { GameState } from '../game/GameState';
import { FlowController } from './flowController';

describe('FlowController', () => {
  it('starts in the menu', () => {
    const flow = new FlowController();
    expect(flow.state).toBe('menu');
    expect(flow.outcome).toBeNull();
  });

  it('walks menu -> game -> results on START then WIN', () => {
    const flow = new FlowController();
    flow.send({ type: 'START' });
    expect(flow.state).toBe('game');
    flow.send({ type: 'WIN' });
    expect(flow.state).toBe('results');
    expect(flow.outcome).toBe('won');
  });

  it('marks a loss and returns to the menu', () => {
    const flow = new FlowController();
    flow.send({ type: 'START' });
    flow.send({ type: 'LOSE' });
    expect(flow.state).toBe('results');
    expect(flow.outcome).toBe('lost');
    flow.send({ type: 'TO_MENU' });
    expect(flow.state).toBe('menu');
  });

  it('stores the game state passed with START', () => {
    const flow = new FlowController();
    const gameState = GameState.createNew(9);
    flow.send({ type: 'START', gameState });
    expect(flow.gameState).toBe(gameState);
  });
});
