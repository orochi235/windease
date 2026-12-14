import { gridStrategy } from '../../../layout/grid/index.js';
import { pageStrategy } from '../../../layout/page.js';
import { stripStrategy } from '../../../layout/strip/index.js';
import type { LayoutStrategy } from '../../../layout-types.js';
import type { Scenario } from '../../invariants.js';
import { type Preset, presetNodes, presetScenario } from '../../preset.js';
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
    .filter(({ node }) => node.strategy === 'grid')
    .map(({ node }) => node.id);
}

/** Every grid container of every preset, flattened to a strategy scenario. */
export function presetGridScenarios(): Scenario[] {
  return PRESETS.flatMap((p) => gridContainerIds(p).map((id) => presetScenario(p, id)));
}
