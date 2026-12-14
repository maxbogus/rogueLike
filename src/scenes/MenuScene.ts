import Phaser from 'phaser';

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    this.add.text(400, 100, 'Roguelike', { fontSize: '40px', color: '#ffffff' }).setOrigin(0.5);
  }
}
