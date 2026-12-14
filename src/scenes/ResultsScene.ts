import Phaser from 'phaser';

export default class ResultsScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ResultsScene' });
  }

  create(): void {
    this.add.text(400, 40, 'Results', { fontSize: '24px', color: '#ffffff' }).setOrigin(0.5);
  }
}
