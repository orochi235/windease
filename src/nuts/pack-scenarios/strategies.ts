import { columnStrategy } from '../../layout/column.js';
import { checkStrategyConfig } from '../../layout/config-check.js';
import { justifiedStrategy } from '../../layout/justified.js';
import { shelfStrategy } from '../../layout/shelf.js';
import { skylineStrategy } from '../../layout/skyline.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { Scenario } from '../invariants.js';
import { type Preset, presetScenario, presetTree } from '../preset.js';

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
 * The root drops saved state and keeps only compatible config the destination uses.
 */
export function withStrategy(preset: Preset, strategy: PackStrategyId): Preset {
  const { mechanics } = preset;
  if (mechanics.strategy === strategy) return preset;
  const { state: _state, ...root } = mechanics;
  const next = { ...root, strategy };
  if (mechanics.config) {
    const destination = PACK_STRATEGIES[strategy];
    const spec = destination.configSpec ?? {};
    const config = Object.fromEntries(
      Object.entries(mechanics.config).filter(
        ([key, value]) =>
          value !== undefined && checkStrategyConfig(strategy, { [key]: value }, spec).length === 0,
      ),
    );
    for (const conflict of destination.configConflicts ?? []) {
      if (conflict.kind !== 'exclusive') continue;
      const first = conflict.keys.find((key) => Object.hasOwn(config, key));
      for (const key of conflict.keys) if (key !== first) delete config[key];
    }
    for (const conflict of destination.configConflicts ?? []) {
      if (conflict.kind === 'ignored' && conflict.when.some((key) => Object.hasOwn(config, key))) {
        delete config[conflict.key];
      }
    }
    if (!destination.cellAt && config.drop && typeof config.drop === 'object') {
      const { cell: _cell, fit: _fit, ...structural } = config.drop;
      if (Object.keys(structural).length) config.drop = structural;
      else delete config.drop;
    }
    next.config = config;
  }
  return { ...preset, mechanics: next };
}

/** How many items the content packs into `preset`'s root. */
export function packItemCount(preset: Preset): number {
  return (presetTree(preset).children ?? []).filter((child) => !child.hidden).length;
}

/** Each preset's root as a flat scenario, run by `packer`. */
export function packScenario(preset: Preset, packer: PackStrategyId): Scenario {
  return presetScenario(withStrategy(preset, packer));
}
