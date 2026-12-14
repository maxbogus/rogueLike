import Phaser from 'phaser';
import { PALETTE } from '../data/palette';
import { GameState } from '../game/GameState';
import { buildMenuButtons, type MenuAction } from '../game/menu';
import { createBrowserSaveManager, type SaveManager } from '../game/SaveManager';
import { flowController } from '../machine/flowController';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    this.add
      .text(400, 100, 'Roguelike', { fontSize: '40px', color: PALETTE.ui.title })
      .setOrigin(0.5);

    const saveManager = createBrowserSaveManager();
    const buttons = buildMenuButtons({ hasSave: saveManager?.hasSave() ?? false });

    buttons.forEach((button, index) => {
      const label = this.add
        .text(400, 220 + index * 48, button.label, {
          fontSize: '20px',
          color: button.enabled ? PALETTE.ui.text : PALETTE.ui.disabled,
        })
        .setOrigin(0.5);
      if (!button.enabled) {
        return;
      }
      label.setInteractive({ useHandCursor: true });
      label.on('pointerover', () => label.setColor(PALETTE.ui.accent));
      label.on('pointerout', () => label.setColor(PALETTE.ui.text));
      label.on('pointerdown', () => this.select(button.id, saveManager));
    });

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ENTER', () => this.select('start', saveManager));
    keyboard?.on('keydown-H', () => this.select('help', saveManager));
  }

  private select(action: MenuAction, saveManager?: SaveManager): void {
    if (action === 'help') {
      this.scene.start('HelpScene');
      return;
    }
    if (action === 'results') {
      this.scene.start('ResultsScene');
      return;
    }
    if (action === 'continue') {
      const loaded = saveManager?.load() ?? null;
      if (!loaded) {
        return;
      }
      flowController.send({ type: 'START', gameState: loaded });
      this.scene.start('StoryScene', { gameState: loaded });
      return;
    }
    const gameState = GameState.createNew();
    flowController.send({ type: 'START', gameState });
    this.scene.start('StoryScene', { gameState });
  }
}
