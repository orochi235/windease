import { expect, it } from 'vitest';
import { checkStrategyConfig } from '../../layout/config-check.js';
import type { Preset } from '../preset.js';
import { STORY_PRESETS } from './catalog.js';
import {
  PACK_STRATEGIES,
  type PackStrategyId,
  packItemCount,
  packScenario,
  withStrategy,
} from './strategies.js';

it.each(Object.keys(PACK_STRATEGIES) as PackStrategyId[])(
  'hands %s only config it reads when a preset switches to it',
  (strategy) => {
    const { name, configSpec, configConflicts } = PACK_STRATEGIES[strategy];
    for (const preset of STORY_PRESETS) {
      const { config } = withStrategy(preset, strategy).mechanics;
      expect(checkStrategyConfig(name, config, configSpec!, configConflicts), preset.id).toEqual(
        [],
      );
    }
  },
);

it('keeps the shared gap and drag config across a switch', () => {
  const keep = STORY_PRESETS.find((p) => p.id === 'google-keep-notes')!;
  expect(withStrategy(keep, 'shelf').mechanics.config).toEqual({
    gap: 16,
    reorder: true,
    touchScroll: 'hold',
  });
  const pins = STORY_PRESETS.find((p) => p.id === 'pinterest-home-feed')!;
  expect(withStrategy(pins, 'shelf').mechanics.config).toEqual({ gap: 16 });
});

const grid = {
  id: 'grid-switch',
  source: 'Grid',
  stress: 'Strategy switch',
  description: 'A grid switched to another packer.',
  viewport: { w: 300, h: 300 },
  mechanics: { id: 'grid', strategy: 'grid', state: { selected: 2 } },
} satisfies Preset;

it('validates shared config values against the destination strategy', () => {
  const switching = (justify: string, columnWidth: number) =>
    withStrategy(
      { ...grid, mechanics: { ...grid.mechanics, config: { justify, columnWidth } } },
      'column',
    );
  expect(switching('between', -1).mechanics.config).toEqual({});
  expect(switching('center', 120).mechanics.config).toEqual({
    justify: 'center',
    columnWidth: 120,
  });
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
      ...('item' in mechanics ? { item: mechanics.item } : {}),
      id: 'root',
      strategy: 'shelf',
      ...('children' in mechanics ? { children: [...mechanics.children] } : {}),
    },
    ...(children && { data: { children: { root: [...children.root] } } }),
  };
  expect(packItemCount(preset)).toBe(1);
  expect(packItemCount(preset)).toBe(packScenario(preset, 'shelf').items.length);
});

it('reconciles conflicting column options after filtering', () => {
  const config = { cols: 3, columnWidth: 120, cell: { w: 120 }, justify: 'center' };
  expect(
    withStrategy({ ...grid, mechanics: { ...grid.mechanics, config } }, 'column').mechanics.config,
  ).toEqual({ cols: 3 });
});

it.each([{}, { split: true }])(
  'drops cell policies while retaining structural options %j',
  (structural) => {
    const drop = { ...structural, cell: 'displace', fit: 'refuse' };
    const source = { ...grid, mechanics: { ...grid.mechanics, config: { drop } } };
    const { config } = withStrategy(source, 'shelf').mechanics;
    expect(config).toEqual(Object.keys(structural).length ? { drop: structural } : {});
    expect(source.mechanics.config.drop).toEqual({
      ...structural,
      cell: 'displace',
      fit: 'refuse',
    });
  },
);
