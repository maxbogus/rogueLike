# Project Map — rogueLike

## Что это

Roguelike-игра (начиналась как 24h-челлендж): подземелье, монстры, NPC, инвентарь,
сюжет. Стек и паттерны — от донора `puzzle`.

## Стек

- TypeScript 5 (strict) + Phaser 3.90 + xstate 5
- Сборка — Vite 6, тесты — Vitest 4 (node env), линт — ESLint 9 + Prettier
- Пакетный менеджер — Yarn 4 (Corepack, `nodeLinker: node-modules`)

## Структура

```
src/main.ts              точка входа (Phaser bootstrap)
src/game/                домен: GameState, SaveManager (без Phaser)
src/procedural/          SeededRandom, DungeonGenerator
src/domain/              сущности, фабрики, AI (без Phaser)
src/data/                конфиги сущностей (ENTITIES), сюжет
src/machine/             gameFlowMachine (xstate)
src/scenes/              Phaser-сцены (Menu/Game/Results/Help/Story/Dialogue)
```

## Команды

```bash
yarn dev            # Vite dev-сервер
yarn build          # tsc --noEmit + vite build
yarn preview        # предпросмотр dist
yarn type-check     # tsc --noEmit
yarn test           # vitest run
yarn lint           # eslint .
yarn format         # prettier --write .
yarn format:check   # prettier --check .
```

## Правила

- Домен (`src/game`, `src/procedural`, `src/domain`, `src/data`) не импортирует Phaser.
- Задачи и бэклог — в **TaskHub** (проект `roguelike`), не в markdown.
- Сюжет — арка B (`books/fiction-book` «Скептицизм»): подъём из подземелья к поверхности,
  монстры = архетипы `character_types`. Три уровня сложности (7 → 53 → 211 этажей, простые
  числа), открываются последовательно; финал — «ты и есть система».
- В бою слабый отбегает (сравнение `threatScore`); монстры воюют с NPC и игроком.
- Два вида этажей (`floorKindForFloor(seed, floor)`): `residential` — NPC и приход монстра
  после `monsterArrivalTurn` ходов (детерминированно); `wild` — только монстры.
- Акторы (монстры/NPC) живут в `GameState.actors`. Взаимодействие с NPC — `interactWithNpc`
  (клавиша «Пробел»): разовый предмет (бесплатно или за integrity) либо реплика.
- Бой с игроком: движение в монстра — удар (`GameState.tryAttack`), после каждого хода —
  AI-тик акторов (`tickActors`): монстры/NPC действуют через `AIBrain` (игрок — враждебная
  цель, монстры бьют и игрока, и NPC); занятые клетки не перекрываются.
- Дроп: гибель монстра детерминированно роняет предмет из его `loot` (клетка гибели,
  `floorItems`); бросок — `rollLoot` в `src/procedural/loot.ts` от seed+floor+turn+actor.
- Прокачка (T4.7): убийство даёт XP (`xp` у монстров), порог → уровень (+макс. целостность,
  +1 очко трейта). Трейты — `src/data/traits.ts` (1-3 ранга), выбор `GameState.chooseTrait`
  (клавиши Z/X/C/V); `PLAYER.statGrowth` масштабирует старт по тирам; `SAVE_VERSION` 7.
- Имя героя раскрывается на тире 2 — там, где достижим worldLevel 9 «Имя» (cap 9).
  Откровения по тирам: 0 — «Пространство» (REV-2), 1 — «Враги» (REV-3),
  2 — «Имя» (REV-1) + «Система» (REV-4); `revelationsForTier`, вывод в результатах.
