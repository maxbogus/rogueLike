import Phaser from 'phaser';
import { createActor } from 'xstate';
import { canStep, isExit } from '../domain/map/movement';
import { GameState } from '../game/GameState';
import { gameFlowMachine, type GameFlowEvent } from '../machine/gameFlowMachine';
import { Tile } from '../procedural/DungeonGenerator';

const TILE_SIZE = 16;

const TILE_COLORS: Record<Tile, number> = {
  [Tile.Wall]: 0x1b1b2f,
  [Tile.Floor]: 0x2e2e4a,
  [Tile.Stairs]: 0xffd54f,
};

export default class GameScene extends Phaser.Scene {
  private state!: GameState;
  private player!: Phaser.GameObjects.Text;
  private sendFlow?: (event: GameFlowEvent) => void;

  constructor() {
    super({ key: 'GameScene' });
  }

  init(data: { seed?: number } = {}): void {
    this.state = GameState.createNew(data.seed);
  }

  create(): void {
    const flow = createActor(gameFlowMachine);
    flow.start();
    flow.send({ type: 'START', gameState: this.state });
    this.sendFlow = (event) => flow.send(event);

    this.drawMap();
    this.spawnPlayer();

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-UP', () => this.tryMove(0, -1));
    keyboard?.on('keydown-DOWN', () => this.tryMove(0, 1));
    keyboard?.on('keydown-LEFT', () => this.tryMove(-1, 0));
    keyboard?.on('keydown-RIGHT', () => this.tryMove(1, 0));
  }

  private drawMap(): void {
    const map = this.state.currentMap;
    const graphics = this.add.graphics();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        graphics.fillStyle(TILE_COLORS[map.tiles[y][x]], 1);
        graphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  private spawnPlayer(): void {
    const pos = this.state.position;
    this.player = this.add
      .text(pos.x * TILE_SIZE + TILE_SIZE / 2, pos.y * TILE_SIZE + TILE_SIZE / 2, '@', {
        fontSize: '14px',
        color: '#e6e6e6',
      })
      .setOrigin(0.5);
  }

  private tryMove(dx: number, dy: number): void {
    const map = this.state.currentMap;
    if (!canStep(map, this.state.position, dx, dy)) {
      return;
    }
    this.state.move(dx, dy);
    const pos = this.state.position;
    this.player.setPosition(pos.x * TILE_SIZE + TILE_SIZE / 2, pos.y * TILE_SIZE + TILE_SIZE / 2);
    if (isExit(map, pos)) {
      this.onExit();
    }
  }

  /** Exit (stairs) sends WIN to the game-flow machine and opens results. */
  private onExit(): void {
    this.sendFlow?.({ type: 'WIN' });
    this.scene.start('ResultsScene');
  }
}
