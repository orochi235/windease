import { MIN_NAVIGABLE_PX } from '../../focus/minimum-extent.js';
import type { LayoutItem, LayoutStrategy } from '../../layout-types.js';
import { readCount, selectByCapacity } from '../capacity.js';
import { PROPOSE_AFFORDANCE, type PureAffordanceProposals } from '../placement-proposal.js';
import { renamedZoom, zoomedOf } from '../zoom.js';
import type { StripConfig } from './config.js';
import { awaitsMeasure, collapseOf, effectiveMaxAxis, requestedAxis } from './extent.js';
import { layoutStrip } from './layout.js';
import { stripLimits } from './limits.js';
import { placedOf } from './placed.js';
import { dispatchStrip } from './reach.js';
import { mainSizes, requestedRowAxis, sizedByHints } from './row.js';
import { crossOf } from './shape.js';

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
  arranges: 'row',
  configSpec: {
    axis: ['x', 'y'],
    gap: 'number',
    padding: 'number',
    fill: 'boolean',
    defaultItemSize: 'number',
    resizable: 'boolean',
    resizeMode: ['redistribute', 'neighbor'],
    overshoot: ['destroy', 'hide'],
    buryThreshold: 'number',
    maxItems: 'number',
    step: 'number',
    zoom: 'string',
    overflowMode: ['squeeze', 'scroll', 'unplaced', 'overlap'],
    oversize: ['clamp', 'overflow'],
    peek: 'number',
    justify: ['start', 'center', 'end', 'between'],
    crossAlign: ['stretch', 'center', 'start', 'end'],
  },
  canAccept(items, options, context): boolean {
    // A reorder adds no child, so a row already over its cap still takes one.
    if (context?.reorder) return true;
    const cap = readCount((options as StripConfig).maxItems);
    return cap === undefined || items.length <= cap;
  },
  shownChildren({ items, options, container }) {
    const cfg = options as StripConfig;
    const padding = 2 * (cfg.padding ?? 0);
    const zoomed = zoomedOf(items, options.zoom);
    if (zoomed)
      return !container ||
        (container.w - padding >= MIN_NAVIGABLE_PX && container.h - padding >= MIN_NAVIGABLE_PX)
        ? [zoomed.id]
        : [];
    const axis = cfg.axis ?? 'x';
    if (!container) {
      const cap = readCount(cfg.maxItems) ?? items.length;
      const { placed } = selectByCapacity(items, Math.min(items.length, cap));
      const hinted = sizedByHints(placed, axis);
      const rowExtent = (item: LayoutItem) =>
        (awaitsMeasure(item, axis)
          ? requestedAxis(item, axis)
          : requestedRowAxis(item, axis, cfg, hinted)) ?? Infinity;
      // A row where nothing states a size has not been sized yet, rather than
      // being a row of zero-width panes.
      const sized =
        cfg.defaultItemSize !== undefined ||
        placed.some((item) => rowExtent(item) >= MIN_NAVIGABLE_PX);
      return placed
        .filter((item) => {
          const extent = sized ? rowExtent(item) : (requestedAxis(item, axis) ?? Infinity);
          return (
            collapseOf(item) === undefined &&
            extent >= MIN_NAVIGABLE_PX &&
            (effectiveMaxAxis(item, axis) ?? Infinity) >= MIN_NAVIGABLE_PX
          );
        })
        .map(({ id }) => id);
    }
    const main = axis === 'x' ? container.w : container.h;
    const { placed } = placedOf(items, cfg, axis, main);
    const usable = main - padding - (cfg.gap ?? 0) * Math.max(0, placed.length - 1);
    const sizes = mainSizes(placed, cfg, axis, usable);
    const cross = (axis === 'x' ? container.h : container.w) - padding;
    return placed
      .filter((item, index) => {
        const size = sizes[index]!;
        return (
          collapseOf(item) === undefined &&
          size >= MIN_NAVIGABLE_PX &&
          crossOf(item, cfg, axis, size, cross).extent >= MIN_NAVIGABLE_PX
        );
      })
      .map(({ id }) => id);
  },
  renameChild({ from, to, options, items }) {
    const patch = renamedZoom(items, options, from, to);
    return patch.zoom === undefined ? {} : { options: patch };
  },
  limits: stripLimits,
  layout: layoutStrip,
  dispatchAffordance: dispatchStrip,
};

Object.assign(stripStrategy, {
  [PROPOSE_AFFORDANCE]: dispatchStrip,
} satisfies PureAffordanceProposals<void>);
