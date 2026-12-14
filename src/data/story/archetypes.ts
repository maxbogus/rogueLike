import type { ArchetypeDef } from './types';

/** Four ways people relate to the flow (`world.md` level 5 / `physics.md`). */
export const ARCHETYPES: ArchetypeDef[] = [
  {
    id: 'escalator',
    name: 'Эскалатор',
    behavior: 'навязывает, эскалирует',
    fon: 'сильный, нестабильный, разрушительный',
    risk: 'высокий (войны, культы, катастрофы)',
    revealedAtLevel: 5,
  },
  {
    id: 'appropriator',
    name: 'Цеплятель',
    behavior: 'заимствует, адаптирует',
    fon: 'средний, стабильный, разнонаправленный',
    risk: 'низкий (быстро учатся)',
    revealedAtLevel: 5,
  },
  {
    id: 'skeptic',
    name: 'Скептик',
    behavior: 'изолирует свой фон',
    fon: 'минимальный',
    risk: 'средний (изгой, может сломать чужую веру)',
    revealedAtLevel: 5,
  },
  {
    id: 'zen_master',
    name: 'Дзен-мастер',
    behavior: 'согласуется с течением',
    fon: 'полный, но гармоничный',
    risk: 'минимальный (редки)',
    revealedAtLevel: 4,
  },
];
