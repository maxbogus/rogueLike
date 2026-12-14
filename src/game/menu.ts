/**
 * Main-menu model — who can be clicked and when (pure, no Phaser).
 *
 * `Continue` is only enabled when a save exists, matching T2.1.
 */

export type MenuAction = 'start' | 'continue' | 'help' | 'results';

export interface MenuButton {
  id: MenuAction;
  label: string;
  enabled: boolean;
}

export function buildMenuButtons(options: { hasSave: boolean }): MenuButton[] {
  return [
    { id: 'start', label: 'Начать', enabled: true },
    { id: 'continue', label: 'Продолжить', enabled: options.hasSave },
    { id: 'help', label: 'Справка', enabled: true },
    { id: 'results', label: 'Результаты', enabled: true },
  ];
}
