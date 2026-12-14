import { describe, expect, it } from 'vitest';
import { GameState } from '../game/GameState';
import { FlowController } from './flowController';

describe('FlowController', () => {
  it('starts in the menu', () => {
    const flow = new FlowController();
    expect(flow.state).toBe('menu');
    expect(flow.outcome).toBeNull();
  });

  it('walks menu -> story -> game -> results', () => {
    const flow = new FlowController();
    flow.send({ type: 'START' });
    expect(flow.state).toBe('story');
    flow.send({ type: 'CONTINUE' });
    expect(flow.state).toBe('game');
    flow.send({ type: 'WIN' });
    expect(flow.state).toBe('results');
    expect(flow.outcome).toBe('won');
  });

  it('marks a loss and returns to the menu', () => {
    const flow = new FlowController();
    flow.send({ type: 'START' });
    flow.send({ type: 'CONTINUE' });
    flow.send({ type: 'LOSE' });
    expect(flow.state).toBe('results');
    expect(flow.outcome).toBe('lost');
    flow.send({ type: 'TO_MENU' });
    expect(flow.state).toBe('menu');
  });

  it('opens a dialogue and comes back to the game', () => {
    const flow = new FlowController();
    flow.send({ type: 'START' });
    flow.send({ type: 'DIALOGUE' });
    expect(flow.state).toBe('dialogue');
    flow.send({ type: 'CONTINUE' });
    expect(flow.state).toBe('game');
  });

  it('stores the game state passed with START', () => {
    const flow = new FlowController();
    const gameState = GameState.createNew(9);
    flow.send({ type: 'START', gameState });
    expect(flow.gameState).toBe(gameState);
  });
});
