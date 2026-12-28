import { columnStrategy } from '../../layout/column.js';
import { checkStrategyConfig } from '../../layout/config-check.js';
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
  const strategy = preset.mechanics.strategy;
  if (strategy === undefined || !Object.hasOwn(PACK_STRATEGIES, strategy)) {
    throw new Error(
      `preset ${preset.id} uses ${strategy ?? 'no strategy'}, which is not a pack strategy`,
    );
  }
  return strategy as PackStrategyId;
}

/**
 * `preset` with its root packed by `strategy` instead — how one preset is run through every packer.
 * The root drops saved state and keeps only config entries the destination accepts.
 */
export function withStrategy(preset: Preset, strategy: PackStrategyId): Preset {
  const { mechanics } = preset;
  if (mechanics.strategy === strategy) return preset;
  const { state: _state, ...root } = mechanics;
  const next = { ...root, strategy };
  if (mechanics.config) {
    const spec = PACK_STRATEGIES[strategy].configSpec ?? {};
    next.config = Object.fromEntries(
      Object.entries(mechanics.config).filter(
        ([key, value]) =>
          value !== undefined && checkStrategyConfig(strategy, { [key]: value }, spec).length === 0,
      ),
    );
  }
  return { ...preset, mechanics: next };
}

/** How many items the content packs into `preset`'s root. */
export function packItemCount(preset: Preset): number {
  const { id, children } = preset.mechanics;
  const added = preset.data?.children;
  return (
    (children?.length ?? 0) + (added && Object.hasOwn(added, id) ? (added[id]?.length ?? 0) : 0)
  );
}

/** Each preset's root as a flat scenario, run by `packer`. */
export function packScenario(preset: Preset, packer: PackStrategyId): Scenario {
  return presetScenario(withStrategy(preset, packer));
}
