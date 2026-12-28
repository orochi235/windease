import { expect, it } from 'vitest';
import { checkStrategyConfig } from '../../layout/config-check.js';
import type { Preset } from '../preset.js';
import { STORY_PRESETS } from './catalog.js';
import { PACK_STRATEGIES, packItemCount, packScenario, type PackStrategyId, withStrategy } from './strategies.js';

it.each(Object.keys(PACK_STRATEGIES) as PackStrategyId[])(
  'hands %s only config it reads when a preset switches to it',
  (strategy) => {
    const { name, configSpec } = PACK_STRATEGIES[strategy];
    for (const preset of STORY_PRESETS) {
      const { config } = withStrategy(preset, strategy).mechanics;
      expect(checkStrategyConfig(name, config, configSpec!), preset.id).toEqual([]);
    }
  },
);

it('keeps the shared gap and drag config across a switch', () => {
  const keep = STORY_PRESETS.find((p) => p.id === 'google-keep-notes')!;
  expect(withStrategy(keep, 'shelf').mechanics.config).toEqual({ gap: 16, reorder: true });
  const pins = STORY_PRESETS.find((p) => p.id === 'pinterest-home-feed')!;
  expect(withStrategy(pins, 'shelf').mechanics.config).toEqual({ gap: 16 });
});

const grid: Preset = {
  id: 'grid-switch',
  source: 'Grid',
  stress: 'Strategy switch',
  viewport: { w: 300, h: 300 },
  mechanics: { id: 'grid', strategy: 'grid', state: { selected: 2 } },
};

it('validates shared config values against the destination strategy', () => {
  const switching = (justify: string, gap: number) =>
    withStrategy({ ...grid, mechanics: { ...grid.mechanics, config: { justify, gap } } }, 'column');
  expect(switching('between', -1).mechanics.config).toEqual({});
  expect(switching('center', 12).mechanics.config).toEqual({ justify: 'center', gap: 12 });
});

it('drops saved state when switching strategies', () => {
  expect(packScenario(grid, 'shelf').state).toBeUndefined();
});

it.each([
  [{ children: [{ id: 'visible' }, { id: 'hidden', hidden: true }] }, undefined],
  [{ children: [{ id: 'visible' }] }, { root: [{ id: 'hidden', hidden: true }] }],
  [{ item: { hidden: true } }, { root: [{ id: 'hidden' }, { id: 'visible', hidden: false }] }],
] as const)('counts only packed children from mechanics and data', (mechanics, children) => {
  const preset: Preset = {
    ...grid,
    mechanics: {
      ...mechanics,
      id: 'root',
      strategy: 'shelf',
      ...('children' in mechanics ? { children: [...mechanics.children] } : {}),
    },
    ...(children && { data: { children: { root: [...children.root] } } }),
  };
  expect(packItemCount(preset)).toBe(1);
  expect(packItemCount(preset)).toBe(packScenario(preset, 'shelf').items.length);
});
