# rogueLike — бэклог

> Задачи проекта ведутся в **TaskHub** (проект `roguelike`), а не в этом файле.
> `project://roguelike/backlog` / MCP `taskhub__*` — единственный источник истины.
>
> Этот файл — маркер источника `root-backlog` для регистрации проекта в TaskHub.
> Таблицу задач здесь намеренно не дублируем: `import-all` не должен перетирать
> богатые поля (`acceptance_criteria`, `meta.rice`) и плодить дубли.

## Фазы (карта, оценка)

| Фаза | Содержание                                                                                                                        | Часы |
| ---- | --------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 0    | Скелет и тулинг: Vite + TS strict, ESLint/Prettier, Vitest, Phaser bootstrap                                                      | ~6   |
| 1    | Домен (без Phaser): конфигуратор сущностей (фракции, threatScore), GameState, SeededRandom, DungeonGenerator, save, xstate-машина | ~12  |
| 2    | Презентация: MenuScene / GameScene / ResultsScene / HelpScene                                                                     | ~5   |
| 3    | Механики: бой, AI (assess→attack/flee/wander), война монстры↔NPC, fog, инвентарь, ловушки, артефакты, материализация, уровни      | ~17  |
| 4    | Сюжет (арка B — books/fiction «Скептицизм»), контент, визуал, статистика                                                          | ~9   |

## Сюжет

Арка B — `books/fiction-book`: CTO-исекай, мир, где вера материализует реальность.
Этажи = уровни раскрытия мира, монстры = архетипы `character_types`.

## Стек

Vite + TypeScript (strict) + Phaser 3.90 + xstate 5 + Vitest; домен без Phaser.
Доноры: `puzzle` (игровой стек/паттерны), `landings/lab_landing` (доки/дисциплина).
