import Phaser from 'phaser';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    this.add.text(400, 40, 'Game', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
  }
}
