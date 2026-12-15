import type { LayoutStrategy } from '../../layout-types.js';
import { readCount, selectByCapacity } from '../capacity.js';
import { zoomedOf } from '../zoom.js';
import type { StripConfig } from './config.js';
import { dispatchStrip } from './drag/dispatch.js';
import { collapseOf, effectiveMaxAxis, requestedAxis } from './extent.js';
import { layoutStrip } from './layout.js';
import { placedOf } from './placed.js';
import { mainSizes } from './row.js';

/**
 * Stacks children along one axis, sharing the main-axis extent and filling the
 * cross axis. `{ axis: 'y' }` is what used to be called "stack". Config takes
 * `axis`, `gap` and `padding`.
 *
 * Honors `placement.size` on the main axis for fixed-px panes and
 * `placement.share` for proportional ones, and emits a gutter between each
 * pair. `store.split` builds nested strips, which is how binary splits are made.
 * @group Strategies
 */
export const stripStrategy: LayoutStrategy<void, string> = {
  name: 'strip',
  configSpec: {
    axis: ['x', 'y'],
    gap: 'number',
    padding: 'number',
    fill: 'boolean',
    defaultItemSize: 'number',
    resizable: 'boolean',
    resizeMode: ['redistribute', 'neighbor'],
    overshoot: ['destroy', 'hide', 'join'],
    joinOnOvershoot: 'boolean',
    buryThreshold: 'number',
    joinThreshold: 'number',
    maxItems: 'number',
    step: 'number',
    zoom: 'string',
    overflowMode: ['squeeze', 'scroll', 'unplaced', 'overlap'],
    oversize: ['clamp', 'overflow'],
    peek: 'number',
    justify: ['start', 'center', 'end', 'between'],
    crossAlign: ['stretch', 'center', 'start', 'end'],
  },
  canAccept(items, options): boolean {
    const cap = readCount((options as StripConfig).maxItems);
    return cap === undefined || items.length <= cap;
  },
  shownChildren({ items, options, container }) {
    const zoomed = zoomedOf(items, options.zoom);
    if (zoomed) return [zoomed.id];
    const cfg = options as StripConfig;
    const axis = cfg.axis ?? 'x';
    if (!container) {
      const cap = readCount(cfg.maxItems) ?? items.length;
      const { placed } = selectByCapacity(items, Math.min(items.length, cap));
      return placed
        .filter(
          (item) =>
            collapseOf(item) === undefined &&
            requestedAxis(item, axis) !== 0 &&
            effectiveMaxAxis(item, axis) !== 0,
        )
        .map(({ id }) => id);
    }
    const main = axis === 'x' ? container.w : container.h;
    const { placed } = placedOf(items, cfg, axis, main);
    const usable = main - 2 * (cfg.padding ?? 0) - (cfg.gap ?? 0) * Math.max(0, placed.length - 1);
    const sizes = mainSizes(placed, cfg, axis, usable);
    return placed
      .filter((item, index) => collapseOf(item) === undefined && sizes[index]! > 0)
      .map(({ id }) => id);
  },
  layout: layoutStrip,
  dispatchAffordance: dispatchStrip,
};
