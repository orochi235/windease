import { expect, it } from 'vitest';
import { checkStrategyConfig } from '../../layout/config-check.js';
import type { Preset } from '../preset.js';
import { STORY_PRESETS } from './catalog.js';
import { PACK_STRATEGIES, packScenario, type PackStrategyId, withStrategy } from './strategies.js';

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
