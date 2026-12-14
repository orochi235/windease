import { columnStrategy } from '../../layout/column.js';
import { justifiedStrategy } from '../../layout/justified.js';
import { shelfStrategy } from '../../layout/shelf.js';
import { skylineStrategy } from '../../layout/skyline.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { Scenario } from '../invariants.js';
import { type Preset, presetScenario } from '../preset.js';

export const PACKERS = ['shelf', 'skyline', 'column'] as const;
export type PackerId = (typeof PACKERS)[number];

/** Every strategy a pack preset may name: the three packers, and justified rows. */
export type PackStrategyId = PackerId | 'justified';

export const PACK_STRATEGIES: Record<PackStrategyId, LayoutStrategy<void, string>> = {
  shelf: shelfStrategy,
  skyline: skylineStrategy,
  column: columnStrategy,
  justified: justifiedStrategy,
};

/** The strategy `preset` names for its root. */
export function ownStrategy(preset: Preset): PackStrategyId {
  return preset.mechanics.strategy as PackStrategyId;
}

/** `preset` with its root packed by `strategy` instead — how one preset is run through every packer. */
export function withStrategy(preset: Preset, strategy: PackStrategyId): Preset {
  return { ...preset, mechanics: { ...preset.mechanics, strategy } };
}

/** How many items the content packs into `preset`'s root. */
export function packItemCount(preset: Preset): number {
  return preset.data?.children?.[preset.mechanics.id]?.length ?? 0;
}

/** Each preset's root as a flat scenario, run by `packer`. */
export function packScenario(preset: Preset, packer: PackStrategyId): Scenario {
  return presetScenario(withStrategy(preset, packer));
}
