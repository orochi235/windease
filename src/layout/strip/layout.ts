import type {
  Affordance,
  HiddenItem,
  LayoutItem,
  LayoutResult,
  PlacedRect,
  Size,
} from '../../layout-types.js';
import { PACK_EPSILON } from '../pack.js';
import { SEAM_SIZE } from '../seam-bury.js';
import { zoomedOf, zoomLayout } from '../zoom.js';
import { boundsFor, trailingBounds } from './bounds.js';
import type { StripConfig } from './config.js';
import { buryFor, revealHandles, stickTo } from './handles.js';
import { placedOf, seamed } from './placed.js';
import { justified, mainSizes, overlapSpacing, resizesTrailing } from './row.js';
import { crossOf, placedRect } from './shape.js';
import { stepOf } from './step.js';

/** `stripStrategy.layout`: places the row's panes and emits a seam between each pair. */
export function layoutStrip({
  items,
  container,
  options,
  preview,
  hidden,
}: {
  items: LayoutItem[];
  container: Size;
  state: void;
  options: Record<string, unknown>;
  preview?: { insertId: string; insertIndex?: number; cursor: { x: number; y: number } };
  hidden?: HiddenItem[];
}): LayoutResult<string> {
  const cfg = options as StripConfig;
  const axis = cfg.axis ?? 'x';
  const gap = cfg.gap ?? 0;
  const padding = cfg.padding ?? 0;
  const resizable = cfg.resizable ?? true;
  const step = stepOf(cfg);

  const placements = new Map<string, PlacedRect>();
  const affordances: Affordance[] = [];
  if (items.length === 0) {
    affordances.push(...revealHandles(cfg, axis, container, hidden, items, [], [], padding));
    const empty: LayoutResult<string> = { placements, affordances };
    if (preview) empty.isPreview = true;
    return empty;
  }

  const zoomed = zoomedOf(items, cfg.zoom);
  if (zoomed) {
    const result = zoomLayout(items, zoomed, container, padding);
    if (preview) result.isPreview = true;
    return result;
  }

  const main = axis === 'x' ? container.w : container.h;
  const { placed: placedItems, unplaced, shut } = placedOf(items, cfg, axis, main);

  const usableMain = main - 2 * padding - gap * Math.max(0, placedItems.length - 1);
  const sizes = mainSizes(placedItems, cfg, axis, usableMain);
  const starts: number[] = [];
  const overlapped = overlapSpacing(cfg, sizes, usableMain);
  const free = overlapped === undefined ? usableMain - sizes.reduce((s, v) => s + v, 0) : 0;
  const trailing = resizesTrailing(cfg, free);
  const { lead, spacing } =
    overlapped === undefined
      ? justified(cfg, free, gap, placedItems.length)
      : // An overlapping row consumes the whole extent it was given, so
        // there is no free space left for `justify` to place.
        { lead: 0, spacing: overlapped };

  if (axis === 'x') {
    const y = padding;
    const h = Math.max(0, container.h - 2 * padding);
    let x = padding + lead;
    for (let i = 0; i < placedItems.length; i++) {
      const item = placedItems[i]!;
      const w = sizes[i]!;
      starts.push(x);
      const cross = crossOf(item, cfg, 'x', w, h);
      placements.set(
        item.id,
        placedRect(item, { x, y: y + cross.offset, z: 0, w, h: cross.extent }),
      );
      if (resizable && seamed(item, placedItems[i + 1])) {
        const bury = buryFor(cfg, item, placedItems[i + 1]);
        affordances.push({
          id: `resize-x-${item.id}`,
          kind: 'resize-x',
          rect: { x: x + w - SEAM_SIZE / 2, y, z: 0, w: SEAM_SIZE, h },
          cursor: 'ew-resize',
          childId: item.id,
          affects: trailing
            ? [placedItems[i + 1]!.id]
            : cfg.resizeMode === 'neighbor' && placedItems[i + 1]
              ? [item.id, placedItems[i + 1]!.id]
              : [item.id],
          bounds: trailing
            ? trailingBounds('x', x + w - padding, placedItems[i + 1]!, sizes[i + 1]!, free, step)
            : boundsFor(
                item,
                w,
                placedItems,
                'x',
                usableMain,
                cfg.resizeMode === 'neighbor' && placedItems[i + 1]
                  ? { item: placedItems[i + 1]!, extent: sizes[i + 1]! }
                  : undefined,
                step,
              ),
          ...(bury ? { bury, join: bury } : {}),
        });
      }
      x += w + spacing;
    }
  } else {
    const x = padding;
    const w = Math.max(0, container.w - 2 * padding);
    let y = padding + lead;
    for (let i = 0; i < placedItems.length; i++) {
      const item = placedItems[i]!;
      const h = sizes[i]!;
      starts.push(y);
      const cross = crossOf(item, cfg, 'y', h, w);
      placements.set(
        item.id,
        placedRect(item, { x: x + cross.offset, y, z: 0, w: cross.extent, h }),
      );
      if (resizable && seamed(item, placedItems[i + 1])) {
        const bury = buryFor(cfg, item, placedItems[i + 1]);
        affordances.push({
          id: `resize-y-${item.id}`,
          kind: 'resize-y',
          rect: { x, y: y + h - SEAM_SIZE / 2, z: 0, w, h: SEAM_SIZE },
          cursor: 'ns-resize',
          childId: item.id,
          affects: trailing
            ? [placedItems[i + 1]!.id]
            : cfg.resizeMode === 'neighbor' && placedItems[i + 1]
              ? [item.id, placedItems[i + 1]!.id]
              : [item.id],
          bounds: trailing
            ? trailingBounds('y', y + h - padding, placedItems[i + 1]!, sizes[i + 1]!, free, step)
            : boundsFor(
                item,
                h,
                placedItems,
                'y',
                usableMain,
                cfg.resizeMode === 'neighbor' && placedItems[i + 1]
                  ? { item: placedItems[i + 1]!, extent: sizes[i + 1]! }
                  : undefined,
                step,
              ),
          ...(bury ? { bury, join: bury } : {}),
        });
      }
      y += h + spacing;
    }
  }
  const last = placedItems.length - 1;
  const end = last < 0 ? padding + lead : starts[last]! + sizes[last]!;
  for (const { item, before } of shut) {
    const at = starts[before] ?? end;
    const cross = Math.max(0, (axis === 'x' ? container.h : container.w) - 2 * padding);
    placements.set(
      item.id,
      placedRect(
        item,
        axis === 'x'
          ? { x: at, y: padding, z: 0, w: 0, h: cross }
          : { x: padding, y: at, z: 0, w: cross, h: 0 },
      ),
    );
  }
  const result: LayoutResult<string> = { placements, affordances };
  if (cfg.overflowMode === 'scroll') {
    const sticky = stickTo(placedItems, sizes, axis, padding, spacing, placements, affordances);
    if (sticky.size > 0) result.sticky = sticky;
  }
  affordances.push(...revealHandles(cfg, axis, container, hidden, items, placedItems, starts, end));
  // Children hold their constraints and the row grows past the container
  // rather than crushing them; say so instead of leaving it to be noticed.
  const consumed =
    starts.reduce((end, at, index) => Math.max(end, at + sizes[index]!), padding) + padding;
  const excess = consumed - main;
  if (excess > PACK_EPSILON)
    result.overflow = axis === 'x' ? { w: excess, h: 0 } : { w: 0, h: excess };
  if (unplaced.length > 0) result.unplaced = unplaced;
  if (preview) result.isPreview = true;
  return result;
}
