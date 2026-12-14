import Phaser from 'phaser';
import { createActor } from 'xstate';
import { ITEMS } from '../data/items';
import { computeFog, visionRadius } from '../domain/map/fog';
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
  private statusText!: Phaser.GameObjects.Text;
  private inventoryText!: Phaser.GameObjects.Text;
  private itemTexts: Phaser.GameObjects.Text[] = [];
  private mapGraphics!: Phaser.GameObjects.Graphics;
  private fogGraphics!: Phaser.GameObjects.Graphics;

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

    this.mapGraphics = this.add.graphics();
    this.drawMap();
    this.renderItems();
    this.fogGraphics = this.add.graphics();
    this.renderFog();
    this.spawnPlayer();

    const hudY = this.state.currentMap.height * TILE_SIZE + 8;
    this.statusText = this.add.text(8, hudY, '', { fontSize: '12px', color: '#ffffff' });
    this.inventoryText = this.add.text(8, hudY + 16, '', {
      fontSize: '12px',
      color: '#ffffff',
      wordWrap: { width: 780 },
    });
    this.renderHud();

    const keyboard = this.input.keyboard;
    keyboard?.on('keydown-UP', () => this.tryMove(0, -1));
    keyboard?.on('keydown-DOWN', () => this.tryMove(0, 1));
    keyboard?.on('keydown-LEFT', () => this.tryMove(-1, 0));
    keyboard?.on('keydown-RIGHT', () => this.tryMove(1, 0));
    keyboard?.on('keydown', (event: KeyboardEvent) => this.onKey(event));
  }

  private drawMap(): void {
    const map = this.state.currentMap;
    this.mapGraphics.clear();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        this.mapGraphics.fillStyle(TILE_COLORS[map.tiles[y][x]], 1);
        this.mapGraphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  private renderItems(): void {
    for (const text of this.itemTexts) {
      text.destroy();
    }
    this.itemTexts = this.state.floorItems.map((item) => {
      const config = ITEMS[item.itemId];
      return this.add
        .text(
          item.position.x * TILE_SIZE + TILE_SIZE / 2,
          item.position.y * TILE_SIZE + TILE_SIZE / 2,
          config?.glyph ?? '?',
          { fontSize: '14px', color: config?.color ?? '#ffffff' },
        )
        .setOrigin(0.5);
    });
  }

  private renderFog(): void {
    const map = this.state.currentMap;
    const fog = computeFog(
      map,
      this.state.position,
      visionRadius(this.state.awareness),
      new Set(this.state.explored),
    );
    this.fogGraphics.clear();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const fogState = fog[y][x];
        if (fogState === 'visible') {
          continue;
        }
        this.fogGraphics.fillStyle(0x000000, fogState === 'hidden' ? 1 : 0.55);
        this.fogGraphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  private spawnPlayer(): void {
    const pos = this.state.position;
    if (this.player) {
      this.player.setPosition(pos.x * TILE_SIZE + TILE_SIZE / 2, pos.y * TILE_SIZE + TILE_SIZE / 2);
      return;
    }
    this.player = this.add
      .text(pos.x * TILE_SIZE + TILE_SIZE / 2, pos.y * TILE_SIZE + TILE_SIZE / 2, '@', {
        fontSize: '14px',
        color: '#e6e6e6',
      })
      .setOrigin(0.5);
  }

  private renderHud(): void {
    const equipped = this.state.equipment;
    const theme = this.state.currentMap.theme;
    this.statusText.setText(
      `забег ${this.state.difficulty + 1}  этаж ${this.state.floor}/${this.state.finalFloor} — ${theme.name}  integrity ${this.state.integrity}/${this.state.maxIntegrity}  energy ${this.state.energy}  vis ${this.state.visibility}  atk ${this.state.attack}  def ${this.state.defence}  weapon ${equipped.weapon ?? '-'}  armor ${equipped.armor ?? '-'}`,
    );
    const items = this.state.inventory
      .map((id, index) => `${index + 1}:${ITEMS[id]?.name ?? id}`)
      .join('  ');
    this.inventoryText.setText(
      `Инвентарь: ${items || '(пусто)'}  [E] поднять  [1-9] использовать/надеть`,
    );
  }

  private onKey(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (key === 'e') {
      this.tryPickUp();
    } else if (key >= '1' && key <= '9') {
      this.useOrEquip(Number(key) - 1);
    }
  }

  private tryPickUp(): void {
    const picked = this.state.pickUpFromFloor();
    if (picked) {
      this.renderItems();
      this.renderHud();
    }
  }

  private useOrEquip(index: number): void {
    const itemId = this.state.inventory[index];
    if (!itemId) {
      return;
    }
    const config = ITEMS[itemId];
    const isHealingArtifact = config?.kind === 'artifact' && (config.effect.heal ?? 0) > 0;
    const changed =
      config?.kind === 'consumable' || isHealingArtifact
        ? this.state.useItem(itemId)
        : this.state.equipItem(itemId);
    if (changed) {
      this.renderHud();
    }
  }

  private tryMove(dx: number, dy: number): void {
    const map = this.state.currentMap;
    if (!canStep(map, this.state.position, dx, dy)) {
      return;
    }
    this.state.move(dx, dy);
    this.state.applyArtifactCosts();
    const pos = this.state.position;
    this.state.revealAround(pos, visionRadius(this.state.awareness));
    this.renderFog();
    this.player.setPosition(pos.x * TILE_SIZE + TILE_SIZE / 2, pos.y * TILE_SIZE + TILE_SIZE / 2);
    this.renderHud();
    if (isExit(map, pos)) {
      this.onExit();
    }
  }

  /** Redraw everything after the floor or difficulty changed. */
  private redrawScene(): void {
    this.drawMap();
    this.renderItems();
    this.renderFog();
    this.spawnPlayer();
    this.renderHud();
  }

  /**
   * Stairs climb up toward the surface: on the surface of a non-final tier the
   * next difficulty tier unlocks and starts; on the final tier the run wins.
   */
  private onExit(): void {
    if (!this.state.isFinalFloor()) {
      this.state.ascend();
      this.redrawScene();
      return;
    }
    if (this.state.isFinalDifficulty()) {
      this.sendFlow?.({ type: 'WIN' });
      this.scene.start('ResultsScene');
      return;
    }
    this.state.beginNextDifficulty();
    this.redrawScene();
  }
}
