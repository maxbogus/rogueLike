import Phaser from 'phaser';
import { hexToNumber } from '../data/contrast';
import { ENTITIES, PLAYER } from '../data/entities';
import { ITEMS } from '../data/items';
import { PALETTE, TILE_COLORS, TILE_GLYPHS } from '../data/palette';
import { TRAPS } from '../data/traps';
import { TRAITS } from '../data/traits';
import { computeFog, visionRadius } from '../domain/map/fog';
import { canStep, isExit } from '../domain/map/movement';
import { GameState, SPELL_ENERGY_COST } from '../game/GameState';
import { buildInventoryView } from '../game/inventoryView';
import { intermissionForLevel, storyLevelForFloor } from '../game/storyView';
import { buildTraitsView } from '../game/traitsView';
import { xpForNextLevel } from '../game/progression';
import { buildRunResult, surfaceOutcome, type RunOutcome } from '../game/results';
import { createBrowserSaveManager, type SaveManager } from '../game/SaveManager';
import { flowController } from '../machine/flowController';
import { Tile } from '../procedural/DungeonGenerator';
import { computeLighting } from '../procedural/lighting';
import { resolveFx, type FxSettings } from '../visual/fxSettings';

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
  private parallaxGraphics?: Phaser.GameObjects.Graphics;
  private grainGraphics?: Phaser.GameObjects.Graphics;
  private fx: FxSettings = resolveFx();
  private uiMode: 'none' | 'inventory' | 'dialogue' | 'character' = 'none';
  private inventoryCursor = 0;
  private modalObjects: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super({ key: 'GameScene' });
  }

  init(data: { gameState?: GameState; seed?: number } = {}): void {
    this.state = data.gameState ?? GameState.createNew(data.seed);
    this.fx = resolveFx();
    this.player = undefined;
    this.itemTexts = [];
    this.trapTexts = [];
    this.actorTexts = [];
    this.stairsText = undefined;
    this.parallaxGraphics = undefined;
    this.grainGraphics = undefined;
    this.uiMode = 'none';
    this.inventoryCursor = 0;
    this.modalObjects = [];
  }

  create(): void {
    this.saveManager = createBrowserSaveManager();
    flowController.send({ type: 'START', gameState: this.state });

    this.mapGraphics = this.add.graphics();
    this.drawMap();
    this.parallaxGraphics = this.add.graphics();
    this.renderParallax();
    this.renderItems();
    this.renderTraps();
    this.renderActors();
    this.fogGraphics = this.add.graphics();
    this.fogGraphics.setDepth(10);
    this.renderFog();
    this.spawnPlayer();
    this.grainGraphics = this.add.graphics();
    this.grainGraphics.setDepth(30);
    this.startGrain();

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
    const stairsText = this.add
      .text(x, y, TILE_GLYPHS[Tile.Stairs], {
        fontSize: '14px',
        color: PALETTE.tileGlyph.stairs,
      })
      .setOrigin(0.5);
    this.stairsText = this.decorateGlyph(stairsText, PALETTE.tileGlyph.stairs);
  }

  private renderItems(): void {
    for (const text of this.itemTexts) {
      text.destroy();
    }
    this.itemTexts = this.state.floorItems.map((item) => {
      const config = ITEMS[item.itemId];
      const color = config?.color ?? PALETTE.ui.text;
      const text = this.add
        .text(
          item.position.x * TILE_SIZE + TILE_SIZE / 2,
          item.position.y * TILE_SIZE + TILE_SIZE / 2,
          config?.glyph ?? '?',
          { fontSize: '14px', color },
        )
        .setOrigin(0.5);
      return this.decorateGlyph(text, color);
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
        const color = config?.color ?? PALETTE.ui.text;
        const text = this.add
          .text(
            placement.position.x * TILE_SIZE + TILE_SIZE / 2,
            placement.position.y * TILE_SIZE + TILE_SIZE / 2,
            config?.glyph ?? '?',
            { fontSize: '14px', color },
          )
          .setOrigin(0.5);
        return this.decorateGlyph(text, color);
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
        const color = actor.interacted ? PALETTE.ui.disabled : (config?.color ?? PALETTE.ui.text);
        const text = this.add
          .text(
            actor.position.x * TILE_SIZE + TILE_SIZE / 2,
            actor.position.y * TILE_SIZE + TILE_SIZE / 2,
            config?.glyph ?? '?',
            { fontSize: '14px', color },
          )
          .setOrigin(0.5);
        return this.decorateGlyph(text, color);
      });
  }

  private renderFog(): void {
    const map = this.state.currentMap;
    const pos = this.state.position;
    const radius = visionRadius(this.state.awareness);
    const fog = computeFog(map, pos, radius, new Set(this.state.explored));
    const light = this.fx.lighting ? computeLighting(map, pos, radius) : null;
    this.fogGraphics.clear();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const fogState = fog[y][x];
        if (fogState === 'visible') {
          if (light) {
            const brightness = light.get(`${x},${y}`) ?? 1;
            const darkness = (1 - brightness) * this.fx.lightingDarkness;
            if (darkness > 0) {
              this.fogGraphics.fillStyle(hexToNumber(PALETTE.fog), darkness);
              this.fogGraphics.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
            }
          }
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
    const text = this.add
      .text(pos.x * TILE_SIZE + TILE_SIZE / 2, pos.y * TILE_SIZE + TILE_SIZE / 2, PLAYER.glyph, {
        fontSize: '14px',
        color: PLAYER.color,
      })
      .setOrigin(0.5);
    this.player = this.decorateGlyph(text, PLAYER.color);
  }

  /** Apply neon bloom + depth to a glyph text without changing its fill colour. */
  private decorateGlyph(text: Phaser.GameObjects.Text, color: string): Phaser.GameObjects.Text {
    text.setDepth(5);
    if (this.fx.bloom) {
      text.setShadow(0, 0, color, this.fx.bloomBlur, false, true);
    }
    return text;
  }

  /** Distant city silhouette that drifts with the hero (parallax depth cue). */
  private renderParallax(): void {
    const g = this.parallaxGraphics;
    if (!g || !this.fx.parallax) {
      return;
    }
    g.clear();
    g.setDepth(1);
    const mapHeight = this.state.currentMap.height * TILE_SIZE;
    const baseY = mapHeight - 24;
    for (let i = 0; i < 44; i++) {
      const buildingWidth = 12 + ((i * 37) % 20);
      const buildingHeight = 16 + ((i * 53) % 64);
      const buildingX = i * 20 - 24;
      g.fillStyle(hexToNumber('#2b3a67'), this.fx.parallaxAlpha);
      g.fillRect(buildingX, baseY - buildingHeight, buildingWidth, buildingHeight);
    }
    const pos = this.state.position;
    g.setPosition(-pos.x * 0.4, -pos.y * 0.2);
  }

  /** Start the animated film-grain overlay (re-seeded on a timer). */
  private startGrain(): void {
    if (!this.fx.grain || !this.grainGraphics) {
      return;
    }
    this.renderGrain();
    this.time.addEvent({
      delay: 140,
      loop: true,
      callback: () => this.renderGrain(),
    });
  }

  /** Redraw the grain overlay with fresh random dots at a subtle alpha. */
  private renderGrain(): void {
    const g = this.grainGraphics;
    if (!g || !this.fx.grain) {
      return;
    }
    g.clear();
    const width = this.scale.width;
    const height = this.scale.height;
    const dots = Math.floor((width * height) / 160);
    for (let i = 0; i < dots; i++) {
      const x = Math.floor(Math.random() * width);
      const y = Math.floor(Math.random() * height);
      g.fillStyle(0xffffff, this.fx.grainAlpha);
      g.fillRect(x, y, 1, 1);
    }
  }

  private renderHud(): void {
    const equipped = this.state.equipment;
    const theme = this.state.currentMap.theme;
    const level = `ур.${this.state.level} xp ${this.state.xp}/${xpForNextLevel(this.state.level)}${
      this.state.traitPoints > 0 ? ` ★${this.state.traitPoints}` : ''
    }`;
    this.statusText.setText(
      `забег ${this.state.difficulty + 1}  этаж ${this.state.floor}/${this.state.finalFloor} — ${theme.name}  integrity ${this.state.integrity}/${this.state.maxIntegrity}  ${level}  energy ${this.state.energy}/${this.state.maxEnergy}  vis ${this.state.visibility}  atk ${this.state.attack}  def ${this.state.defence}  weapon ${equipped.weapon ?? '-'}  armor ${equipped.armor ?? '-'}`,
    );
    const weapon = equipped.weapon ? (ITEMS[equipped.weapon]?.name ?? equipped.weapon) : '—';
    const armor = equipped.armor ? (ITEMS[equipped.armor]?.name ?? equipped.armor) : '—';
    const traitHint =
      this.state.traitPoints > 0
        ? `  Трейт: [Z]${TRAITS.skeptic.name} [X]${TRAITS.escalator.name} [N]${TRAITS.appropriator.name} [V]${TRAITS.zen.name}`
        : '';
    this.inventoryText.setText(
      `Оружие: ${weapon}  Броня: ${armor}  Предметов: ${this.state.inventory.length}  [E] поднять  [Пробел] взаимодействовать  [в монстра] удар  [I] инвентарь  [C] персонаж  [R] отдых  [M] воля${traitHint}`,
    );
  }

  private onKey(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (this.uiMode === 'inventory') {
      this.onInventoryKey(key);
      return;
    }
    if (this.uiMode === 'dialogue') {
      if (key === ' ' || key === 'enter' || key === 'escape') {
        this.closeModal();
      }
      return;
    }
    if (this.uiMode === 'character') {
      this.onCharacterKey(key);
      return;
    }
    if (key === 'e') {
      this.tryPickUp();
    } else if (key === ' ') {
      this.tryInteract();
    } else if (key === 'i') {
      this.openInventory();
    } else if (key === 't') {
      this.openDialogue();
    } else if (key === 'c') {
      this.openCharacterScreen();
    } else if (key === 'r') {
      this.tryRest();
    } else if (key === 'm') {
      this.tryCastSpell();
    } else if (key === 'z') {
      this.tryChooseTrait('skeptic');
    } else if (key === 'x') {
      this.tryChooseTrait('escalator');
    } else if (key === 'n') {
      this.tryChooseTrait('appropriator');
    } else if (key === 'v') {
      this.tryChooseTrait('zen');
    }
  }

  /** Handle keys while the character screen is open. */
  private onCharacterKey(key: string): void {
    if (key === 'escape' || key === 'c') {
      this.closeModal();
      return;
    }
    if (key === 'z') {
      this.tryChooseTrait('skeptic');
    } else if (key === 'x') {
      this.tryChooseTrait('escalator');
    } else if (key === 'n') {
      this.tryChooseTrait('appropriator');
    } else if (key === 'v') {
      this.tryChooseTrait('zen');
    }
  }

  private openCharacterScreen(): void {
    this.uiMode = 'character';
    this.renderCharacterModal();
  }

  /** Draw the character screen: full stats plus the trait menu with descriptions. */
  private renderCharacterModal(): void {
    this.destroyModal();
    const traits = buildTraitsView(this.state);
    const equipped = this.state.equipment;
    const weapon = equipped.weapon ? (ITEMS[equipped.weapon]?.name ?? equipped.weapon) : '—';
    const armor = equipped.armor ? (ITEMS[equipped.armor]?.name ?? equipped.armor) : '—';
    const mapHeight = this.state.currentMap.height * TILE_SIZE;
    const panelY = 8;
    const panelHeight = Math.max(160, mapHeight - 16);

    this.modalObjects.push(
      this.add
        .rectangle(400, panelY, 784, panelHeight, hexToNumber(PALETTE.tiles.floor), 0.96)
        .setOrigin(0.5, 0)
        .setDepth(40),
    );
    this.modalObjects.push(
      this.add
        .text(24, panelY + 8, 'Персонаж  —  [Z][X][N][V] выбрать трейт, [C]/ESC закрыть', {
          fontSize: '14px',
          color: PALETTE.ui.title,
        })
        .setDepth(41),
    );

    const stats =
      `Целостность ${this.state.integrity}/${this.state.maxIntegrity}   Энергия ${this.state.energy}/${this.state.maxEnergy}   ` +
      `Атака ${this.state.attack}   Защита ${this.state.defence}   Осознанность ${this.state.awareness}   Видимость ${this.state.visibility}\n` +
      `Уровень ${this.state.level}   XP ${this.state.xp}/${xpForNextLevel(this.state.level)}   Очки трейтов ${traits.points}\n` +
      `Оружие: ${weapon}   Броня: ${armor}`;
    this.modalObjects.push(
      this.add
        .text(24, panelY + 28, stats, {
          fontSize: '13px',
          color: PALETTE.ui.accent,
          lineSpacing: 4,
          wordWrap: { width: 740 },
        })
        .setDepth(41),
    );

    let y = panelY + 92;
    this.modalObjects.push(
      this.add.text(24, y, 'Трейты:', { fontSize: '13px', color: PALETTE.ui.title }).setDepth(41),
    );
    y += 18;
    for (const entry of traits.entries) {
      const status = entry.owned ? `сейчас: ${entry.current}` : 'не взят';
      const next = entry.nextRank ? ` → ранг ${entry.rank + 1}: ${entry.nextRank}` : ' (максимум)';
      const marker = entry.available ? '◆' : ' ';
      const label = `${marker} ${entry.name} [${entry.rank}/${entry.maxRank}] — ${status}${next}\n    ${entry.description}`;
      this.modalObjects.push(
        this.add
          .text(32, y, label, {
            fontSize: '12px',
            color: entry.available
              ? PALETTE.ui.accent
              : entry.owned
                ? PALETTE.ui.text
                : PALETTE.ui.muted,
            lineSpacing: 2,
            wordWrap: { width: 730 },
          })
          .setDepth(41),
      );
      y += 36;
    }
  }

  /** Handle keys while the inventory modal is open. */
  private onInventoryKey(key: string): void {
    if (key === 'escape' || key === 'i') {
      this.closeModal();
      return;
    }
    const count = this.state.inventory.length;
    if (key === 'arrowup') {
      this.inventoryCursor = Math.max(0, this.inventoryCursor - 1);
      this.renderInventoryModal();
    } else if (key === 'arrowdown') {
      this.inventoryCursor = Math.min(Math.max(0, count - 1), this.inventoryCursor + 1);
      this.renderInventoryModal();
    } else if (key === 'enter') {
      this.useOrEquipSelected();
    } else if (key === 'd') {
      this.dropSelected();
    }
  }

  private openInventory(): void {
    this.uiMode = 'inventory';
    this.inventoryCursor = Math.min(
      this.inventoryCursor,
      Math.max(0, this.state.inventory.length - 1),
    );
    this.renderInventoryModal();
  }

  private closeModal(): void {
    this.uiMode = 'none';
    this.destroyModal();
  }

  private destroyModal(): void {
    for (const object of this.modalObjects) {
      object.destroy();
    }
    this.modalObjects = [];
  }

  /** Draw the inventory overlay: slots, a cursor-navigable list and a detail line. */
  private renderInventoryModal(): void {
    this.destroyModal();
    const view = buildInventoryView(this.state);
    const mapHeight = this.state.currentMap.height * TILE_SIZE;
    const panelY = 8;
    const panelHeight = Math.max(120, mapHeight - 16);

    this.modalObjects.push(
      this.add
        .rectangle(400, panelY, 784, panelHeight, hexToNumber(PALETTE.tiles.floor), 0.96)
        .setOrigin(0.5, 0)
        .setDepth(40),
    );
    this.modalObjects.push(
      this.add
        .text(
          24,
          panelY + 8,
          'Инвентарь  —  ↑/↓ выбор, Enter использовать/надеть, D выбросить, ESC закрыть',
          {
            fontSize: '14px',
            color: PALETTE.ui.title,
          },
        )
        .setDepth(41),
    );

    const weapon = view.weapon ? (ITEMS[view.weapon]?.name ?? view.weapon) : '—';
    const armor = view.armor ? (ITEMS[view.armor]?.name ?? view.armor) : '—';
    this.modalObjects.push(
      this.add
        .text(24, panelY + 28, `Оружие: ${weapon}    Броня: ${armor}`, {
          fontSize: '13px',
          color: PALETTE.ui.accent,
        })
        .setDepth(41),
    );

    if (view.entries.length === 0) {
      this.modalObjects.push(
        this.add
          .text(24, panelY + 52, '(пусто)', { fontSize: '13px', color: PALETTE.ui.disabled })
          .setDepth(41),
      );
      return;
    }

    const listTop = panelY + 52;
    const listBottom = panelY + panelHeight - 48;
    const maxRows = Math.max(1, Math.floor((listBottom - listTop) / 16));
    const offset = Math.max(0, this.inventoryCursor - maxRows + 1);
    const slice = view.entries.slice(offset, offset + maxRows);

    slice.forEach((entry, index) => {
      const selected = offset + index === this.inventoryCursor;
      this.modalObjects.push(
        this.add
          .text(24, listTop + index * 16, `${selected ? '▶' : ' '} ${entry.glyph} ${entry.name}`, {
            fontSize: '13px',
            color: selected ? PALETTE.ui.accent : entry.color,
          })
          .setDepth(41),
      );
    });

    const selectedEntry = view.entries[this.inventoryCursor];
    if (selectedEntry) {
      const effect = selectedEntry.effect ? ` (${selectedEntry.effect})` : '';
      const comparison = selectedEntry.comparison ? `   ⚖ ${selectedEntry.comparison}` : '';
      this.modalObjects.push(
        this.add
          .text(
            24,
            panelY + panelHeight - 36,
            `${selectedEntry.name} — ${selectedEntry.description}${effect}${comparison}`,
            { fontSize: '12px', color: PALETTE.ui.muted, wordWrap: { width: 740 } },
          )
          .setDepth(41),
      );
    }
  }

  private useOrEquipSelected(): void {
    const itemId = this.state.inventory[this.inventoryCursor];
    if (!itemId) {
      return;
    }
    if (this.useOrEquip(itemId)) {
      this.inventoryCursor = Math.min(
        this.inventoryCursor,
        Math.max(0, this.state.inventory.length - 1),
      );
      this.renderInventoryModal();
    }
  }

  private dropSelected(): void {
    const itemId = this.state.inventory[this.inventoryCursor];
    if (!itemId) {
      return;
    }
    if (this.state.dropItem(itemId)) {
      this.inventoryCursor = Math.min(
        this.inventoryCursor,
        Math.max(0, this.state.inventory.length - 1),
      );
      this.persist();
      this.renderItems();
      this.renderHud();
      this.renderInventoryModal();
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
    const lines: string[] = [];
    if (result.kind === 'item' && result.itemId) {
      const name = ITEMS[result.itemId]?.name ?? result.itemId;
      const parts: string[] = [];
      if (result.costPaid > 0) parts.push(`−${result.costPaid} целостности`);
      if ((result.energyPaid ?? 0) > 0) parts.push(`−${result.energyPaid} энергии`);
      if (result.tradedItemId) {
        parts.push(`−${ITEMS[result.tradedItemId]?.name ?? result.tradedItemId}`);
      }
      const cost = parts.length > 0 ? ` (${parts.join(', ')})` : '';
      lines.push(`Получено: ${name}${cost}.`);
    }
    lines.push(...result.lines);
    this.openDialoguePopup(lines);
  }

  /** Open a dismissible dialogue popup (NPC replicas, intermissions). */
  private openDialoguePopup(lines: string[]): void {
    this.uiMode = 'dialogue';
    this.renderDialoguePopup(lines);
  }

  private renderDialoguePopup(lines: string[]): void {
    this.destroyModal();
    const mapHeight = this.state.currentMap.height * TILE_SIZE;
    const panelY = 8;
    const panelHeight = Math.max(120, mapHeight - 16);

    this.modalObjects.push(
      this.add
        .rectangle(400, panelY, 784, panelHeight, hexToNumber(PALETTE.tiles.floor), 0.96)
        .setOrigin(0.5, 0)
        .setDepth(40),
    );
    this.modalObjects.push(
      this.add
        .text(24, panelY + 8, 'Диалог  —  Пробел/Enter/ESC закрыть', {
          fontSize: '14px',
          color: PALETTE.ui.title,
        })
        .setDepth(41),
    );
    const body = lines.length > 0 ? lines.join('\n') : 'Тишина...';
    this.modalObjects.push(
      this.add
        .text(24, panelY + 36, body, {
          fontSize: '16px',
          color: PALETTE.ui.muted,
          lineSpacing: 8,
          wordWrap: { width: 740 },
        })
        .setDepth(41),
    );
  }

  private tryChooseTrait(traitId: string): void {
    const trait = TRAITS[traitId];
    if (!trait || !this.state.chooseTrait(traitId)) {
      return;
    }
    this.persist();
    this.renderHud();
    const rank = this.state.traitRanks[traitId] ?? 0;
    this.showMessage(
      `Трейт: ${trait.name} — ${trait.description} (ранг ${rank}/${trait.maxRank}).`,
    );
    if (this.uiMode === 'character') {
      this.renderCharacterModal();
    }
  }

  /** REST: spend a turn to recover energy (lingering can call a monster). */
  private tryRest(): void {
    const result = this.state.rest();
    if (!result) {
      this.showMessage('Энергия уже полна.');
      return;
    }
    if (!this.afterTurn()) {
      return;
    }
    this.showMessage(
      `Отдых: +${result.energyGained} энергии (${this.state.energy}/${this.state.maxEnergy}).`,
    );
  }

  /** «Воля»: spend energy to blast the nearest hostile in vision range. */
  private tryCastSpell(): void {
    if (this.state.energy < SPELL_ENERGY_COST) {
      this.showMessage('Не хватает энергии на «Волю».');
      return;
    }
    const levelBefore = this.state.level;
    const spell = this.state.castSpell();
    if (!spell) {
      this.showMessage('В радиусе видимости нет врагов.');
      return;
    }
    if (!this.afterTurn()) {
      return;
    }
    const name = ENTITIES[spell.actorId]?.name ?? spell.actorId;
    const base = spell.killed
      ? `${name} испепелён волей.`
      : `Воля ударила ${name}: −${spell.damage} HP.`;
    const levelUp =
      this.state.level > levelBefore ? ` Новый уровень ${this.state.level}: +1 очко трейта!` : '';
    this.showMessage(`${base} (−${spell.energySpent} энергии)${levelUp}`);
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

  private useOrEquip(itemId: string): boolean {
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
    return changed;
  }

  private tryMove(dx: number, dy: number): void {
    if (this.uiMode !== 'none') {
      return;
    }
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
        // Non-hostile residents can be swapped with so the hero never gets walled in.
        if (!this.state.swapWithActor(target)) {
          this.showMessage('Здесь стоит персонаж — пройти нельзя.');
          return;
        }
      } else {
        this.state.move(dx, dy);
      }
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
    this.renderParallax();
    this.renderHud();
    return true;
  }

  /** Redraw everything after the floor or difficulty changed. */
  private redrawScene(): void {
    this.drawMap();
    this.renderParallax();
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
      const levelBefore = storyLevelForFloor(this.state.floor, this.state.difficulty).level;
      this.state.ascend();
      this.persist();
      this.redrawScene();
      const levelAfter = storyLevelForFloor(this.state.floor, this.state.difficulty).level;
      if (levelAfter !== levelBefore) {
        const lines = intermissionForLevel(levelAfter);
        if (lines.length > 0) {
          this.openDialoguePopup(lines);
        }
      }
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
