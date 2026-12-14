import Phaser from 'phaser';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    this.add.text(400, 100, 'Roguelike', { fontSize: '40px', color: '#ffffff' }).setOrigin(0.5);
    this.add
      .text(400, 200, 'Press ENTER or click to start', { fontSize: '16px', color: '#cccccc' })
      .setOrigin(0.5);
    this.add.text(400, 240, 'H — help', { fontSize: '14px', color: '#888888' }).setOrigin(0.5);

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown', (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (key === 'enter') {
        this.scene.start('GameScene');
      } else if (key === 'h') {
        this.scene.start('HelpScene');
      }
    });
    this.input.on('pointerdown', () => this.scene.start('GameScene'));
  }
}
