/**
 * Game flow state machine (xstate v5).
 *
 * Single source of truth for screen transitions: menu -> game -> results -> menu.
 * It deliberately does NOT touch localStorage/SaveManager — persistence is a
 * side effect of the presentation layer, which keeps the machine pure and
 * testable in the node environment (same pattern as the `puzzle` donor).
 */

import { assign, setup } from 'xstate';
import type { GameState } from '../game/GameState';

export interface GameFlowContext {
  gameState: GameState | null;
  outcome: 'won' | 'lost' | null;
}

export type GameFlowEvent =
  | { type: 'START'; gameState?: GameState }
  | { type: 'CONTINUE' }
  | { type: 'DIALOGUE' }
  | { type: 'RETRY' }
  | { type: 'WIN' }
  | { type: 'LOSE' }
  | { type: 'TO_MENU' };

export type GameFlowState = 'menu' | 'story' | 'dialogue' | 'game' | 'results';

export const gameFlowMachine = setup({
  types: {
    context: {} as GameFlowContext,
    events: {} as GameFlowEvent,
  },
  actions: {
    setGameState: assign(({ event }) => {
      if (event.type === 'START') {
        return { gameState: event.gameState ?? null, outcome: null };
      }
      return {};
    }),
    markWon: assign({ outcome: () => 'won' as const }),
    markLost: assign({ outcome: () => 'lost' as const }),
    clearOutcome: assign({ outcome: () => null }),
  },
}).createMachine({
  id: 'gameFlow',
  initial: 'menu',
  context: { gameState: null, outcome: null },
  states: {
    menu: {
      on: {
        START: { target: 'story', actions: 'setGameState' },
      },
    },
    story: {
      on: {
        CONTINUE: { target: 'game' },
        DIALOGUE: { target: 'dialogue' },
        TO_MENU: { target: 'menu', actions: 'clearOutcome' },
      },
    },
    dialogue: {
      on: {
        CONTINUE: { target: 'game' },
        TO_MENU: { target: 'menu', actions: 'clearOutcome' },
      },
    },
    game: {
      on: {
        WIN: { target: 'results', actions: 'markWon' },
        LOSE: { target: 'results', actions: 'markLost' },
        RETRY: { target: 'game', actions: 'clearOutcome' },
        DIALOGUE: { target: 'dialogue' },
        TO_MENU: { target: 'menu', actions: 'clearOutcome' },
      },
    },
    results: {
      on: {
        RETRY: { target: 'game', actions: 'clearOutcome' },
        START: { target: 'game', actions: 'setGameState' },
        TO_MENU: { target: 'menu', actions: 'clearOutcome' },
      },
    },
  },
});
