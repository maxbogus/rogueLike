import type { WorldLevel, WorldRule } from './types';

/**
 * Threshold between the system (dream) and the Logos (reality): world level 8
 * is intentionally absent from `WORLD_LEVELS` (levels run 0..7, then 9). It is
 * the unrepresentable «порог перехода» where the ascent wakes up — a boundary
 * the hero crosses, not a floor he stands on. Kept as a named constant so the
 * gap reads as a deliberate story beat, not a typo.
 */
export const WORLD_LEVEL_THRESHOLD = 8;

/** World rules the hero learns, keyed by the level at which each is revealed. */
export const WORLD_RULES: WorldRule[] = [
  {
    id: 'R-1',
    revealedAtLevel: 1,
    text: 'Мир откликается на состояние героя, а не на его действия.',
  },
  {
    id: 'R-2',
    revealedAtLevel: 2,
    text: 'Люди фонтят — каждый по-своему: кто-то согласован с потоком, кто-то против.',
  },
  {
    id: 'R-3',
    revealedAtLevel: 3,
    text: 'Дао — это согласованность: воля, согласованная с течением, усиливает; против — деформирует.',
  },
  {
    id: 'R-4',
    revealedAtLevel: 4,
    text: 'Дзен — это не пассивность, а согласие с течением.',
  },
  {
    id: 'R-5',
    revealedAtLevel: 5,
    text: 'Четыре типа людей по их поведению с потоком: эскалатор, цеплятель, скептик, дзен-мастер.',
  },
  {
    id: 'R-6',
    revealedAtLevel: 6,
    text: 'За всё платят: материализация расходует целостность, убеждение — целостность других.',
  },
  {
    id: 'R-7',
    revealedAtLevel: 7,
    text: 'Табу: нельзя вернуть мёртвого, создать информацию из ничего, насильно отменить чужую веру, быть вне мира.',
  },
];

/**
 * Nine world-revelation levels (`world.md`), revealed progressively by
 * difficulty: earlier tiers see only the levels they unlock (see
 * `themeForFloor`). Fragments and artifacts are keyed by `revealedAtLevel`.
 */
export const WORLD_LEVELS: WorldLevel[] = [
  {
    floor: 1,
    level: 0,
    title: 'Поток',
    description:
      'Волны, абстракции, ощущения — всё переплетено, нет верха и низа, нет привязки. Декомпозированная идентичность без имени и семьи.',
    tone: 'безвременье, перегрузка, попытка дышать',
    rulesKnown: [],
    archetypes: [],
    fragments: ['F-001', 'F-002', 'F-003', 'F-004', 'F-101', 'F-102', 'F-103'],
    artifacts: ['memory_fragment'],
  },
  {
    floor: 2,
    level: 1,
    title: 'Первая точка опоры',
    description:
      'Поток начинает разделяться: из фона выделяется контур, появляется граница между «я» и «не-я». Если ничего не делать, поток стабилизируется.',
    tone: 'первые секунды «я есть», осторожное любопытство',
    rulesKnown: ['R-1'],
    archetypes: [],
    fragments: ['M-001'],
    artifacts: ['stone_anchor'],
  },
  {
    floor: 3,
    level: 2,
    title: 'Другие',
    description:
      'В потоке появляются другие — сначала тени, потом силуэты, потом персонажи. Они говорят, двигаются, хотят; некоторые меняют поток вокруг себя.',
    tone: 'открытие, осторожное подражание',
    rulesKnown: ['R-1', 'R-2'],
    archetypes: [],
    fragments: ['M-002'],
    artifacts: [],
  },
  {
    floor: 4,
    level: 3,
    title: 'Дао = согласованность',
    description:
      'Первая осознанная попытка: если представление согласуется с тем, чего «хочет» поток, вещь появляется; иначе — не появляется или искорёжена.',
    tone: 'первый опыт могущества, но с условием',
    rulesKnown: ['R-1', 'R-2', 'R-3'],
    archetypes: [],
    fragments: ['M-003'],
    artifacts: [],
  },
  {
    floor: 5,
    level: 4,
    title: 'Дзен = недеяние',
    description:
      'Встреча с человеком, который ничего не делает, но вокруг него мир уже хорош — он не противодействует течению.',
    tone: 'контраст: не всё решается действием',
    rulesKnown: ['R-1', 'R-2', 'R-3', 'R-4'],
    archetypes: ['zen_master'],
    fragments: ['M-004'],
    artifacts: ['echo_shard', 'decayed_relic'],
  },
  {
    floor: 6,
    level: 5,
    title: 'Типы людей',
    description:
      'Герой различает четыре типа людей по их поведению с потоком: эскалаторы, цеплятели, скептики, дзен-мастера.',
    tone: 'классификация людей по их поведению с потоком',
    rulesKnown: ['R-1', 'R-2', 'R-3', 'R-4', 'R-5'],
    archetypes: ['escalator', 'appropriator', 'skeptic', 'zen_master'],
    fragments: ['M-005'],
    artifacts: [],
  },
  {
    floor: 7,
    level: 6,
    title: 'Стоимость и риск',
    description:
      'За всё платят: материализация расходует целостность, убеждение — целостность других, деформация чужого — риск обратной деформации, изоляция фона — невидимость, согласование с течением — потерю контроля.',
    tone: 'могущество — не подарок, а обмен',
    rulesKnown: ['R-1', 'R-2', 'R-3', 'R-4', 'R-5', 'R-6'],
    archetypes: ['escalator', 'appropriator', 'skeptic', 'zen_master'],
    fragments: ['M-006'],
    artifacts: [],
  },
  {
    floor: 8,
    level: 7,
    title: 'Что нельзя',
    description:
      'Табу мира: нельзя вернуть мёртвого, создать информацию из ничего, насильно отменить чужую веру, быть вне мира.',
    tone: 'граница, закон',
    rulesKnown: ['R-1', 'R-2', 'R-3', 'R-4', 'R-5', 'R-6', 'R-7'],
    archetypes: ['escalator', 'appropriator', 'skeptic', 'zen_master'],
    fragments: [],
    artifacts: ['belief_lens'],
  },
  {
    floor: 9,
    level: 9,
    title: 'Имя',
    description:
      'Фрагментов достаточно, чтобы вспомнить своё имя — якорь идентичности, собирающий навыки и эмоции в одну точку. Кульминация первого акта.',
    tone: 'кульминация: имя раскрыто',
    rulesKnown: ['R-1', 'R-2', 'R-3', 'R-4', 'R-5', 'R-6', 'R-7'],
    archetypes: ['escalator', 'appropriator', 'skeptic', 'zen_master'],
    fragments: [],
    artifacts: [],
  },
];
