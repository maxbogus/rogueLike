import Phaser from 'phaser';
import { flowController } from '../machine/flowController';

export default class HelpScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HelpScene' });
  }

  create(): void {
    this.add.text(400, 40, 'Справка', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
    this.add
      .text(
        400,
        160,
        'Стрелки — движение\nE — поднять предмет\n1-9 — использовать/надеть\nЛестница — подъём на этаж выше\n\nESC или ENTER — назад в меню',
        { fontSize: '16px', color: '#cccccc', align: 'center', lineSpacing: 8 },
      )
      .setOrigin(0.5);

    const back = this.add
      .text(400, 420, 'Назад', { fontSize: '18px', color: '#ffffff' })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    back.on('pointerover', () => back.setColor('#ffd54f'));
    back.on('pointerout', () => back.setColor('#ffffff'));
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
