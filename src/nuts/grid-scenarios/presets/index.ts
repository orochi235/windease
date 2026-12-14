import { gridStrategy } from '../../../layout/grid/index.js';
import { areaOf, innerOptions, type PageState, pageStrategy } from '../../../layout/page.js';
import { stripStrategy } from '../../../layout/strip/index.js';
import type { LayoutStrategy } from '../../../layout-types.js';
import { asNodeId } from '../../../node.js';
import type { Scenario } from '../../invariants.js';
import { type Preset, presetNodes, presetScenario, presetToStore } from '../../preset.js';
import { layoutTree } from '../../tree-scenarios/layout-tree.js';
import { EXCEL_PRESETS } from './excel.js';
import { GRAFANA_PRESETS } from './grafana.js';
import { IOS_PRESETS } from './ios.js';
import { KEYBOARD_PRESETS } from './keyboard.js';
import { LAUNCHPAD_PRESETS } from './launchpad.js';
import { PERIODIC_PRESETS } from './periodic-table.js';
import { PIXEL_PRESETS } from './pixel.js';
import { WINDOWS_SNAP_PRESETS, WINDOWS_START_PRESETS } from './windows.js';

/** Every `strategyId` a grid preset names: `page-grid` pages a grid, as Launchpad does. */
export const GRID_STRATEGIES: Record<string, LayoutStrategy<unknown, string, unknown>> = {
  grid: gridStrategy as never,
  'page-grid': pageStrategy(gridStrategy) as never,
  strip: stripStrategy as never,
};

/**
 * Real-software layouts whose containers run `grid`. Spans are in the
 * product's own cell units; viewports are CSS pixels.
 */
export const PRESETS: Preset[] = [
  ...WINDOWS_START_PRESETS,
  ...GRAFANA_PRESETS,
  ...PIXEL_PRESETS,
  ...IOS_PRESETS,
  ...LAUNCHPAD_PRESETS,
  ...EXCEL_PRESETS,
  ...PERIODIC_PRESETS,
  ...KEYBOARD_PRESETS,
  ...WINDOWS_SNAP_PRESETS,
];

/** Ids of every container in `preset` that runs `grid`. */
export function gridContainerIds(preset: Preset): string[] {
  return presetNodes(preset)
    .filter(({ node }) => node.strategy === 'grid' || node.strategy === 'page-grid')
    .map(({ node }) => node.id);
}

/** Each placed grid container of every preset at the size its parent gives it. */
export function presetGridScenarios(): Scenario[] {
  return PRESETS.flatMap((preset) => {
    const grids = new Set(gridContainerIds(preset));
    const store = presetToStore(preset);
    const { passes } = layoutTree(store, preset.mechanics.id, preset.viewport, GRID_STRATEGIES);
    return passes
      .filter(({ id }) => grids.has(id))
      .map(({ id, box }) => {
        const scenario = presetScenario(preset, id, { w: box.w, h: box.h });
        if (store.getNode(asNodeId(id))?.container?.strategyId !== 'page-grid') return scenario;
        const saved = scenario.state as PageState<unknown> | undefined;
        const page = GRID_STRATEGIES['page-grid']!.layout({
          ...scenario,
          state: { page: 0, inner: saved?.inner },
        });
        const { state: _state, ...base } = scenario;
        return {
          ...base,
          container: areaOf(scenario.container, scenario.options).size,
          options: innerOptions(scenario.options),
          items: scenario.items.filter(({ id }) => page.placements.has(id)),
          ...(saved?.inner === undefined ? {} : { state: saved.inner }),
        };
      });
  });
}
