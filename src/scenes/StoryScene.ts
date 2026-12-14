import Phaser from 'phaser';
import { PALETTE } from '../data/palette';
import { GameState } from '../game/GameState';
import { buildFloorStory, formatFloorStory } from '../game/storyView';
import { flowController } from '../machine/flowController';

export default class StoryScene extends Phaser.Scene {
  private gameState!: GameState;

  constructor() {
    super({ key: 'StoryScene' });
  }

  init(data: { gameState?: GameState } = {}): void {
    this.gameState = data.gameState ?? GameState.createNew();
  }

  create(): void {
    const floor = this.gameState.floor;
    const story = buildFloorStory(floor, this.gameState.difficulty);

    this.add
      .text(400, 50, `Этаж ${floor}`, { fontSize: '28px', color: PALETTE.ui.accent })
      .setOrigin(0.5);
    this.add
      .text(400, 110, formatFloorStory(story).join('\n\n'), {
        fontSize: '17px',
        color: PALETTE.ui.muted,
        align: 'center',
        wordWrap: { width: 680 },
        lineSpacing: 6,
      })
      .setOrigin(0.5, 0);

    this.addButton(400, 470, 'Продолжить', () => this.continueToGame());
    this.addButton(400, 515, 'Диалог', () => this.openDialogue());
    this.addButton(400, 560, 'В меню', () => this.toMenu());

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ENTER', () => this.continueToGame());
    keyboard?.on('keydown-ESC', () => this.toMenu());
  }

  private continueToGame(): void {
    flowController.send({ type: 'CONTINUE' });
    this.scene.start('GameScene', { gameState: this.gameState });
  }

  private openDialogue(): void {
    flowController.send({ type: 'DIALOGUE' });
    this.scene.start('DialogueScene', { gameState: this.gameState });
  }

  private toMenu(): void {
    flowController.send({ type: 'TO_MENU' });
    this.scene.start('MenuScene');
  }

  private addButton(x: number, y: number, label: string, onClick: () => void): void {
    const button = this.add
      .text(x, y, label, { fontSize: '18px', color: PALETTE.ui.text })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    button.on('pointerover', () => button.setColor(PALETTE.ui.accent));
    button.on('pointerout', () => button.setColor(PALETTE.ui.text));
    button.on('pointerdown', onClick);
  }
}
