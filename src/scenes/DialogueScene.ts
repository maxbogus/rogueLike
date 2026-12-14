import Phaser from 'phaser';
import { hexToNumber } from '../data/contrast';
import { PALETTE } from '../data/palette';
import { GameState } from '../game/GameState';
import { buildDialogue, type DialogueLine } from '../game/storyView';
import { flowController } from '../machine/flowController';

export default class DialogueScene extends Phaser.Scene {
  private gameState!: GameState;
  private lines: DialogueLine[] = [];
  private index = 0;
  private speakerText!: Phaser.GameObjects.Text;
  private lineText!: Phaser.GameObjects.Text;
  private counterText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'DialogueScene' });
  }

  init(data: { gameState?: GameState } = {}): void {
    this.gameState = data.gameState ?? GameState.createNew();
    this.lines = buildDialogue(this.gameState.floor, this.gameState.difficulty);
    this.index = 0;
  }

  create(): void {
    this.add.text(400, 50, 'Диалог', { fontSize: '24px', color: PALETTE.ui.title }).setOrigin(0.5);
    this.add.rectangle(400, 250, 700, 260, hexToNumber(PALETTE.tiles.floor), 0.9);

    this.speakerText = this.add
      .text(400, 170, '', { fontSize: '18px', color: PALETTE.ui.accent })
      .setOrigin(0.5);
    this.lineText = this.add
      .text(400, 260, '', {
        fontSize: '20px',
        color: PALETTE.ui.muted,
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5);
    this.counterText = this.add
      .text(400, 360, '', { fontSize: '14px', color: PALETTE.ui.disabled })
      .setOrigin(0.5);

    this.addButton(400, 450, 'Далее', () => this.next());
    this.addButton(400, 495, 'В игру', () => this.continueToGame());
    this.addButton(400, 540, 'В меню', () => this.toMenu());

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ENTER', () => this.next());
    keyboard?.on('keydown-ESC', () => this.toMenu());

    this.renderLine();
  }

  private renderLine(): void {
    const line = this.lines[this.index];
    if (!line) {
      this.speakerText.setText('');
      this.lineText.setText('Тишина...');
      this.counterText.setText('');
      return;
    }
    this.speakerText.setText(line.speaker);
    this.lineText.setText(line.text);
    this.counterText.setText(`${this.index + 1} / ${this.lines.length}`);
  }

  private next(): void {
    if (this.lines.length === 0) {
      return;
    }
    this.index = (this.index + 1) % this.lines.length;
    this.renderLine();
  }

  private continueToGame(): void {
    flowController.send({ type: 'CONTINUE' });
    this.scene.start('GameScene', { gameState: this.gameState });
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
