import { expect, it } from 'vitest';
import { checkStrategyConfig } from '../../layout/config-check.js';
import { STORY_PRESETS } from './catalog.js';
import { PACK_STRATEGIES, type PackStrategyId, withStrategy } from './strategies.js';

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
