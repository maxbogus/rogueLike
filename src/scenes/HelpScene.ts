import Phaser from 'phaser';
import { PALETTE } from '../data/palette';
import { flowController } from '../machine/flowController';

export default class HelpScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HelpScene' });
  }

  create(): void {
    this.add.text(400, 40, 'Справка', { fontSize: '24px', color: PALETTE.ui.title }).setOrigin(0.5);
    this.add
      .text(
        400,
        160,
        'Стрелки — движение\nВ монстра — удар\nПробел — взаимодействие с NPC\nE — поднять предмет\nI — инвентарь (использовать/надеть)\nC — персонаж и трейты\nR — отдых (энергия)\nM — воля (магия, тратит энергию)\nВ NPC — поменяться местами\nT — диалог\nЛестница — подъём на этаж выше\n\nESC или ENTER — назад в меню',
        { fontSize: '16px', color: PALETTE.ui.muted, align: 'center', lineSpacing: 8 },
      )
      .setOrigin(0.5);

    const back = this.add
      .text(400, 420, 'Назад', { fontSize: '18px', color: PALETTE.ui.text })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    back.on('pointerover', () => back.setColor(PALETTE.ui.accent));
    back.on('pointerout', () => back.setColor(PALETTE.ui.text));
    back.on('pointerdown', () => this.toMenu());

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-ESC', () => this.toMenu());
    keyboard?.on('keydown-ENTER', () => this.toMenu());
  }

  private toMenu(): void {
    flowController.send({ type: 'TO_MENU' });
    this.scene.start('MenuScene');
  }
}
