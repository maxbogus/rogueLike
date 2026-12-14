import Phaser from 'phaser';
import { PALETTE } from '../data/palette';
import { FLOORS_PER_DIFFICULTY } from '../data/story/tiers';
import { GameState } from '../game/GameState';
import { buildRunResult, formatRunResult, type RunOutcome } from '../game/results';
import { flowController } from '../machine/flowController';

export interface ResultsSceneData {
  outcome?: RunOutcome;
  state?: GameState;
}

export default class ResultsScene extends Phaser.Scene {
  private resultData: ResultsSceneData = {};

  constructor() {
    super({ key: 'ResultsScene' });
  }

  init(data: ResultsSceneData = {}): void {
    this.resultData = data;
  }

  create(): void {
    this.add
      .text(400, 40, 'Результаты', { fontSize: '24px', color: PALETTE.ui.title })
      .setOrigin(0.5);
    this.add
      .text(400, 160, this.buildLines().join('\n'), {
        fontSize: '16px',
        color: PALETTE.ui.muted,
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5);

    const actions = this.buildActions();
    actions.forEach((action, index) => {
      const label = this.add
        .text(400, 440 + index * 40, action.label, {
          fontSize: '18px',
          color: PALETTE.ui.text,
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      label.on('pointerover', () => label.setColor(PALETTE.ui.accent));
      label.on('pointerout', () => label.setColor(PALETTE.ui.text));
      label.on('pointerdown', action.run);
    });

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ESC', () => this.toMenu());
    keyboard?.on('keydown-ENTER', () => this.toMenu());
  }

  private buildLines(): string[] {
    const { outcome, state } = this.resultData;
    if (!outcome || !state) {
      return ['Данных о забеге пока нет.'];
    }
    return formatRunResult(buildRunResult(state.toJSON(), outcome));
  }

  private buildActions(): { label: string; run: () => void }[] {
    const actions: { label: string; run: () => void }[] = [
      { label: 'В меню', run: () => this.toMenu() },
    ];
    const next = this.nextAction();
    if (next) {
      actions.unshift(next);
    }
    return actions;
  }

  private nextAction(): { label: string; run: () => void } | null {
    const { outcome, state } = this.resultData;
    if (!state || outcome === 'won') {
      return null;
    }
    if (outcome === 'completed' && state.difficulty < FLOORS_PER_DIFFICULTY.length - 1) {
      return {
        label: 'Дальше',
        run: () => {
          state.beginNextDifficulty();
          flowController.send({ type: 'START', gameState: state });
          this.scene.start('GameScene', { gameState: state });
        },
      };
    }
    return {
      label: 'Заново',
      run: () => {
        const fresh = GameState.createNew(undefined, state.difficulty);
        flowController.send({ type: 'START', gameState: fresh });
        this.scene.start('GameScene', { gameState: fresh });
      },
    };
  }

  private toMenu(): void {
    flowController.send({ type: 'TO_MENU' });
    this.scene.start('MenuScene');
  }
}
