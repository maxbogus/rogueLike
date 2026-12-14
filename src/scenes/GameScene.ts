import Phaser from 'phaser';
import { hexToNumber } from '../data/contrast';
import { ENTITIES, PLAYER } from '../data/entities';
import { ITEMS } from '../data/items';
import { PALETTE, TILE_COLORS, TILE_GLYPHS } from '../data/palette';
import { TRAPS } from '../data/traps';
import { TRAITS } from '../data/traits';
import { computeFog, visionRadius } from '../domain/map/fog';
import { canStep, isExit } from '../domain/map/movement';
import { GameState } from '../game/GameState';
import { xpForNextLevel } from '../game/progression';
import { buildRunResult, surfaceOutcome, type RunOutcome } from '../game/results';
import { createBrowserSaveManager, type SaveManager } from '../game/SaveManager';
import { flowController } from '../machine/flowController';
import { Tile } from '../procedural/DungeonGenerator';

const TILE_SIZE = 16;

const TILE_FILL: Record<Tile, number> = {
  [Tile.Wall]: hexToNumber(TILE_COLORS[Tile.Wall]),
  [Tile.Floor]: hexToNumber(TILE_COLORS[Tile.Floor]),
  [Tile.Stairs]: hexToNumber(TILE_COLORS[Tile.Stairs]),
};

export default class GameScene extends Phaser.Scene {
  private state!: GameState;
  private player?: Phaser.GameObjects.Text;
  private saveManager?: SaveManager;
  private statusText!: Phaser.GameObjects.Text;
  private inventoryText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private itemTexts: Phaser.GameObjects.Text[] = [];
  private trapTexts: Phaser.GameObjects.Text[] = [];
  private actorTexts: Phaser.GameObjects.Text[] = [];
  private stairsText?: Phaser.GameObjects.Text;
  private mapGraphics!: Phaser.GameObjects.Graphics;
  private fogGraphics!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'GameScene' });
  }

  init(data: { gameState?: GameState; seed?: number } = {}): void {
    this.state = data.gameState ?? GameState.createNew(data.seed);
    this.player = undefined;
    this.itemTexts = [];
    this.trapTexts = [];
    this.actorTexts = [];
    this.stairsText = undefined;
  }

  create(): void {
    this.saveManager = createBrowserSaveManager();
    flowController.send({ type: 'START', gameState: this.state });

    this.mapGraphics = this.add.graphics();
    this.drawMap();
    this.renderItems();
    this.renderTraps();
    this.renderActors();
    this.fogGraphics = this.add.graphics();
    this.fogGraphics.setDepth(10);
    this.renderFog();
    this.spawnPlayer();

    const hudY = this.state.currentMap.height * TILE_SIZE + 8;
    this.statusText = this.add.text(8, hudY, '', {
      fontSize: '12px',
      color: PALETTE.ui.text,
    });
    this.inventoryText = this.add.text(8, hudY + 16, '', {
      fontSize: '12px',
      color: PALETTE.ui.text,
      wordWrap: { width: 780 },
    });
    this.messageText = this.add.text(8, hudY + 40, '', {
      fontSize: '12px',
      color: PALETTE.ui.accent,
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
        this.mapGraphics.fillStyle(TILE_FILL[map.tiles[y][x]], 1);
        this.mapGraphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }
    this.renderStairsGlyph();
  }

  /** Draw the stairs glyph so the exit reads clearly on the dim palette. */
  private renderStairsGlyph(): void {
    const stairs = this.state.currentMap.stairs;
    const x = stairs.x * TILE_SIZE + TILE_SIZE / 2;
    const y = stairs.y * TILE_SIZE + TILE_SIZE / 2;
    if (this.stairsText) {
      this.stairsText.setPosition(x, y);
      return;
    }
    this.stairsText = this.add
      .text(x, y, TILE_GLYPHS[Tile.Stairs], {
        fontSize: '14px',
        color: PALETTE.tileGlyph.stairs,
      })
      .setOrigin(0.5);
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
          { fontSize: '14px', color: config?.color ?? PALETTE.ui.text },
        )
        .setOrigin(0.5);
    });
  }

  /** Render traps the hero's awareness reveals (spent traps stay hidden). */
  private renderTraps(): void {
    for (const text of this.trapTexts) {
      text.destroy();
    }
    this.trapTexts = this.state.detectedTraps
      .filter((placement) => !placement.triggered)
      .map((placement) => {
        const config = TRAPS[placement.trapId];
        return this.add
          .text(
            placement.position.x * TILE_SIZE + TILE_SIZE / 2,
            placement.position.y * TILE_SIZE + TILE_SIZE / 2,
            config?.glyph ?? '?',
            { fontSize: '14px', color: config?.color ?? PALETTE.ui.text },
          )
          .setOrigin(0.5);
      });
  }

  private renderActors(): void {
    for (const text of this.actorTexts) {
      text.destroy();
    }
    this.actorTexts = this.state.actors
      .filter((actor) => actor.hp > 0)
      .map((actor) => {
        const config = ENTITIES[actor.id];
        return this.add
          .text(
            actor.position.x * TILE_SIZE + TILE_SIZE / 2,
            actor.position.y * TILE_SIZE + TILE_SIZE / 2,
            config?.glyph ?? '?',
            {
              fontSize: '14px',
              color: actor.interacted ? PALETTE.ui.disabled : (config?.color ?? PALETTE.ui.text),
            },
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
        this.fogGraphics.fillStyle(hexToNumber(PALETTE.fog), fogState === 'hidden' ? 1 : 0.55);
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
      .text(pos.x * TILE_SIZE + TILE_SIZE / 2, pos.y * TILE_SIZE + TILE_SIZE / 2, PLAYER.glyph, {
        fontSize: '14px',
        color: PLAYER.color,
      })
      .setOrigin(0.5);
  }

  private renderHud(): void {
    const equipped = this.state.equipment;
    const theme = this.state.currentMap.theme;
    const level = `ур.${this.state.level} xp ${this.state.xp}/${xpForNextLevel(this.state.level)}${
      this.state.traitPoints > 0 ? ` ★${this.state.traitPoints}` : ''
    }`;
    this.statusText.setText(
      `забег ${this.state.difficulty + 1}  этаж ${this.state.floor}/${this.state.finalFloor} — ${theme.name}  integrity ${this.state.integrity}/${this.state.maxIntegrity}  ${level}  energy ${this.state.energy}  vis ${this.state.visibility}  atk ${this.state.attack}  def ${this.state.defence}  weapon ${equipped.weapon ?? '-'}  armor ${equipped.armor ?? '-'}`,
    );
    const items = this.state.inventory
      .map((id, index) => `${index + 1}:${ITEMS[id]?.name ?? id}`)
      .join('  ');
    const traitHint =
      this.state.traitPoints > 0
        ? `  Трейт: [Z]${TRAITS.skeptic.name} [X]${TRAITS.escalator.name} [C]${TRAITS.appropriator.name} [V]${TRAITS.zen.name}`
        : '';
    this.inventoryText.setText(
      `Инвентарь: ${items || '(пусто)'}  [E] поднять  [Пробел] взаимодействовать  [в монстра] удар  [1-9] использовать/надеть${traitHint}`,
    );
  }

  private onKey(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (key === 'e') {
      this.tryPickUp();
    } else if (key === ' ') {
      this.tryInteract();
    } else if (key === 't') {
      this.openDialogue();
    } else if (key === 'z') {
      this.tryChooseTrait('skeptic');
    } else if (key === 'x') {
      this.tryChooseTrait('escalator');
    } else if (key === 'c') {
      this.tryChooseTrait('appropriator');
    } else if (key === 'v') {
      this.tryChooseTrait('zen');
    } else if (key >= '1' && key <= '9') {
      this.useOrEquip(Number(key) - 1);
    }
  }

  private tryInteract(): void {
    const result = this.state.interactWithAdjacentNpc();
    if (!result) {
      return;
    }
    this.persist();
    this.renderActors();
    this.renderHud();
    if (result.kind === 'item' && result.itemId) {
      const name = ITEMS[result.itemId]?.name ?? result.itemId;
      const cost = result.costPaid > 0 ? ` (−${result.costPaid} целостности)` : '';
      this.showMessage(`Получено: ${name}${cost}. ${result.lines.join(' ')}`);
    } else {
      this.showMessage(result.lines.join(' '));
    }
  }

  private tryChooseTrait(traitId: string): void {
    const trait = TRAITS[traitId];
    if (!trait || !this.state.chooseTrait(traitId)) {
      return;
    }
    this.persist();
    this.renderHud();
    const rank = this.state.traitRanks[traitId] ?? 0;
    this.showMessage(`Трейт: ${trait.name} (ранг ${rank}/${trait.maxRank}).`);
  }

  private showMessage(text: string): void {
    this.messageText?.setText(text);
  }

  private openDialogue(): void {
    flowController.send({ type: 'DIALOGUE' });
    this.scene.start('DialogueScene', { gameState: this.state });
  }

  private tryPickUp(): void {
    const picked = this.state.pickUpFromFloor();
    if (picked) {
      this.persist();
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
      this.persist();
      this.renderHud();
    }
  }

  private tryMove(dx: number, dy: number): void {
    const map = this.state.currentMap;
    if (!canStep(map, this.state.position, dx, dy)) {
      return;
    }

    const integrityBefore = this.state.integrity;
    const arrivalsBefore = this.state.arrivals;
    const levelBefore = this.state.level;
    const target = { x: this.state.position.x + dx, y: this.state.position.y + dy };

    const attack = this.state.tryAttack(dx, dy);
    if (!attack) {
      if (this.state.actorAt(target)) {
        this.showMessage('Здесь стоит персонаж — пройти нельзя.');
        return;
      }
      this.state.move(dx, dy);
    }
    if (!this.afterTurn()) {
      return;
    }

    const hurt = integrityBefore - this.state.integrity;
    const levelUp =
      this.state.level > levelBefore ? ` Новый уровень ${this.state.level}: +1 очко трейта!` : '';
    if (attack) {
      const name = ENTITIES[attack.actorId]?.name ?? attack.actorId;
      const base = attack.killed ? `${name} повержен.` : `Удар по ${name}: −${attack.damage} HP.`;
      this.showMessage(`${base}${hurt > 0 ? ` Ты получил ${hurt} урона.` : ''}${levelUp}`);
      return;
    }
    if (this.state.arrivals > arrivalsBefore) {
      this.showMessage(`Монстр пришёл на этаж!${levelUp}`);
    } else if (hurt > 0) {
      this.showMessage(`Ты получил ${hurt} урона.${levelUp}`);
    } else if (levelUp) {
      this.showMessage(levelUp.trim());
    }
    if (isExit(map, this.state.position)) {
      this.onExit();
    }
  }

  /** Post-turn bookkeeping: artifact costs, death, save, fog, actors, HUD. */
  private afterTurn(): boolean {
    this.state.applyArtifactCosts();
    if (!this.state.isAlive()) {
      this.finishRun('lost');
      return false;
    }
    this.persist();
    const pos = this.state.position;
    this.state.revealAround(pos, visionRadius(this.state.awareness));
    this.renderFog();
    this.player?.setPosition(pos.x * TILE_SIZE + TILE_SIZE / 2, pos.y * TILE_SIZE + TILE_SIZE / 2);
    this.renderItems();
    this.renderActors();
    this.renderHud();
    return true;
  }

  /** Redraw everything after the floor or difficulty changed. */
  private redrawScene(): void {
    this.drawMap();
    this.renderItems();
    this.renderTraps();
    this.renderActors();
    this.renderFog();
    this.spawnPlayer();
    this.showMessage('');
    this.renderHud();
  }

  /**
   * Stairs climb toward the surface. Reaching the surface completes the run
   * (or wins on the final tier) and shows the results screen.
   */
  private onExit(): void {
    const outcome = surfaceOutcome(this.state.difficulty, this.state.floor);
    if (outcome === null) {
      this.state.ascend();
      this.persist();
      this.redrawScene();
      return;
    }
    if (outcome === 'completed') {
      this.state.unlockNextDifficulty();
    }
    this.finishRun(outcome);
  }

  /** End the run: drop the save, notify the flow machine and show results. */
  private finishRun(outcome: RunOutcome): void {
    this.saveManager?.recordRun(buildRunResult(this.state.toJSON(), outcome));
    this.saveManager?.deleteSave();
    flowController.send({ type: outcome === 'lost' ? 'LOSE' : 'WIN' });
    this.scene.start('ResultsScene', { outcome, state: this.state });
  }

  private persist(): void {
    this.saveManager?.save(this.state);
  }
}
