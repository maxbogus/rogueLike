import { describe, expect, it } from 'vitest';
import { buildMenuButtons } from './menu';

describe('buildMenuButtons', () => {
  it('offers start, continue, help and results in order', () => {
    const buttons = buildMenuButtons({ hasSave: false });
    expect(buttons.map((button) => button.id)).toEqual(['start', 'continue', 'help', 'results']);
    expect(buttons.map((button) => button.label)).toEqual([
      'Начать',
      'Продолжить',
      'Справка',
      'Результаты',
    ]);
  });

  it('disables Continue until a save exists', () => {
    const withoutSave = buildMenuButtons({ hasSave: false });
    expect(withoutSave.find((button) => button.id === 'continue')?.enabled).toBe(false);

    const withSave = buildMenuButtons({ hasSave: true });
    expect(withSave.find((button) => button.id === 'continue')?.enabled).toBe(true);
  });

  it('keeps start, help and results always enabled', () => {
    for (const hasSave of [false, true]) {
      const buttons = buildMenuButtons({ hasSave });
      for (const id of ['start', 'help', 'results'] as const) {
        expect(buttons.find((button) => button.id === id)?.enabled).toBe(true);
      }
    }
  });
});
