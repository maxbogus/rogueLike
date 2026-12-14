import type { MemoryFragment } from './types';

/**
 * Hero fragments from `characters/protagonist.md`: skills (F-001..F-004),
 * emotions (F-101..F-103) and unconfirmed memories (M-001..M-006). Fragments
 * are experienced in the flow from level 0; memories are never confirmed
 * before the culmination.
 */
export const FRAGMENTS: MemoryFragment[] = [
  // Skill fragments — known from level 0.
  {
    id: 'F-001',
    kind: 'skill',
    text: 'Декомпозиция сложного на части',
    revealedAtLevel: 0,
    confirmedAtLevel: 0,
  },
  {
    id: 'F-002',
    kind: 'skill',
    text: 'Обнаружение паттернов в шуме',
    revealedAtLevel: 0,
    confirmedAtLevel: 0,
  },
  {
    id: 'F-003',
    kind: 'skill',
    text: 'Оценка согласованности/диссонанса',
    revealedAtLevel: 0,
    confirmedAtLevel: 0,
  },
  {
    id: 'F-004',
    kind: 'skill',
    text: 'Архитектурное мышление (DDD, bounded contexts)',
    revealedAtLevel: 0,
    confirmedAtLevel: 0,
  },
  // Emotion fragments.
  {
    id: 'F-101',
    kind: 'emotion',
    text: 'Тёплое чувство, направленное «туда»',
    revealedAtLevel: 0,
    confirmedAtLevel: 0,
  },
  {
    id: 'F-102',
    kind: 'emotion',
    text: 'Удовлетворение от решённой задачи',
    revealedAtLevel: 0,
    confirmedAtLevel: 0,
  },
  {
    id: 'F-103',
    kind: 'emotion',
    text: 'Настороженность к хайпу',
    revealedAtLevel: 0,
    confirmedAtLevel: 0,
  },
  // Memory fragments — experienced at level 0, never confirmed before the culmination.
  {
    id: 'M-001',
    kind: 'memory',
    text: '«...30 релизов в месяц...»',
    revealedAtLevel: 0,
    confirmedAtLevel: null,
  },
  {
    id: 'M-002',
    kind: 'memory',
    text: 'Запах машинного масла, гараж',
    revealedAtLevel: 0,
    confirmedAtLevel: null,
  },
  {
    id: 'M-003',
    kind: 'memory',
    text: '«...Прорыв года...»',
    revealedAtLevel: 0,
    confirmedAtLevel: null,
  },
  {
    id: 'M-004',
    kind: 'memory',
    text: 'Стеклянные стены, город за окном',
    revealedAtLevel: 0,
    confirmedAtLevel: null,
  },
  {
    id: 'M-005',
    kind: 'memory',
    text: 'Чей-то смех, маленькая рука в руке',
    revealedAtLevel: 0,
    confirmedAtLevel: null,
  },
  {
    id: 'M-006',
    kind: 'memory',
    text: 'Москва ночью с высоты',
    revealedAtLevel: 0,
    confirmedAtLevel: null,
  },
];
