import Phaser from 'phaser';

export default class ResultsScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ResultsScene' });
  }

  create(): void {
    this.add.text(400, 40, 'Results', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
    this.add
      .text(400, 160, 'ENTER или ESC — назад в меню', { fontSize: '16px', color: '#cccccc' })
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
