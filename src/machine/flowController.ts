/**
 * Flow controller — a thin wrapper over the shared `gameFlowMachine` actor.
 *
 * The Phaser scenes share one controller so screen transitions (`START`,
 * `WIN`, `LOSE`, `TO_MENU`) are real machine events rather than ad-hoc
 * `scene.start` calls. The machine itself stays pure; persistence remains a
 * presentation-layer side effect.
 */

import { createActor } from 'xstate';
import { gameFlowMachine, type GameFlowEvent } from './gameFlowMachine';

export class FlowController {
  private readonly actor = createActor(gameFlowMachine);

  constructor() {
    this.actor.start();
  }

  send(event: GameFlowEvent): void {
    this.actor.send(event);
  }

  get state(): string {
    return String(this.actor.getSnapshot().value);
  }

  get outcome(): 'won' | 'lost' | null {
    return this.actor.getSnapshot().context.outcome;
  }

  get gameState() {
    return this.actor.getSnapshot().context.gameState;
  }
}

/** Shared instance used by the Phaser scenes. */
export const flowController = new FlowController();
