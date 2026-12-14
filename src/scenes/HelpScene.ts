import Phaser from 'phaser';

export default class HelpScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HelpScene' });
  }

  create(): void {
    this.add.text(400, 40, 'Help', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
    this.add
      .text(
        400,
        160,
        'Стрелки — движение\nE — поднять предмет\n1-9 — использовать/надеть\nЛестница — подъём на этаж выше\n\nESC или ENTER — назад в меню',
        { fontSize: '16px', color: '#cccccc', align: 'center', lineSpacing: 8 },
      )
      .setOrigin(0.5);

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown', (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === 'escape' || key === 'enter') {
        this.scene.start('MenuScene');
      }
    });
  }
}
