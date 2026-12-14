import Phaser from 'phaser';

export default class HelpScene extends Phaser.Scene {
  constructor() {
    super({ key: 'HelpScene' });
  }

  create(): void {
    this.add.text(400, 40, 'Help', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
  }
}
