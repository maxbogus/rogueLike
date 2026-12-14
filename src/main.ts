import Phaser from 'phaser';
import { PALETTE } from './data/palette';
import { MenuScene, StoryScene, DialogueScene, GameScene, ResultsScene, HelpScene } from './scenes';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: 800,
  height: 600,
  parent: 'game-container',
  backgroundColor: PALETTE.background,
  scene: [MenuScene, StoryScene, DialogueScene, GameScene, ResultsScene, HelpScene],
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
};

new Phaser.Game(config);
