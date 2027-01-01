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
import { zoomLayout } from '../zoom.js';
import { seamPair } from './bounds.js';
import type { StripConfig } from './config.js';
import { collapseOf } from './extent.js';
import { buryFor, revealHandles, stickTo } from './handles.js';
import { seamed, stripPanes } from './placed.js';
import { seamBounds, withLazyBounds } from './reach.js';
import { anchorsEnd, mainSizes, rowSpacing } from './row.js';
import { crossOf, placedRect, zoomedStripRect } from './shape.js';

function measurementWidths(
  items: LayoutItem[],
  unplaced: readonly string[],
  cfg: StripConfig,
  container: Size,
  hinted?: boolean,
): ReadonlyMap<string, number> {
  const axis = cfg.axis ?? 'x';
  const padding = cfg.padding ?? 0;
  const width = Math.max(0, container.w - 2 * padding);
  const height = Math.max(0, container.h - 2 * padding);
  const withheld = new Set(unplaced);
  const open = items.filter((item) => collapseOf(item) !== 0);
  const main = axis === 'x' ? width : height;
  const fullCross = axis === 'x' ? height : width;
  // Size the row with all open children so a held pane gets the same kind
  // of width as its neighbors, including a share of any fill space.
  const usable = main - (cfg.gap ?? 0) * Math.max(0, open.length - 1);
  const sizes = mainSizes(open, cfg, axis, usable, hinted);
  const widths = new Map<string, number>();
  for (const [index, item] of open.entries()) {
    if (!withheld.has(item.id)) continue;
    const main = sizes[index] ?? 0;
    const { extent: cross } = crossOf(item, cfg, axis, main, fullCross);
    const rect = placedRect(
      item,
      {
        x: 0,
        y: 0,
        z: 0,
        w: axis === 'x' ? main : cross,
        h: axis === 'x' ? cross : main,
      },
      cfg,
    );
    widths.set(item.id, rect.turn?.w ?? rect.w);
  }
  return widths;
}

/** `stripStrategy.layout`: places the row's panes and emits a seam between each pair. */
export function layoutStrip(
  {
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
  },
  hinted?: boolean,
): LayoutResult<string> {
  const cfg = options as StripConfig;
  const axis = cfg.axis ?? 'x';
  const gap = cfg.gap ?? 0;
  const padding = cfg.padding ?? 0;
  const resizable = cfg.resizable ?? true;

  const placements = new Map<string, PlacedRect>();
  const affordances: Affordance[] = [];
  if (items.length === 0) {
    affordances.push(...revealHandles(cfg, axis, container, hidden, items, [], [], padding));
    const empty: LayoutResult<string> = { placements, affordances };
    if (preview) empty.isPreview = false;
    return empty;
  }

  const main = axis === 'x' ? container.w : container.h;
  const panes = stripPanes(items, cfg, axis, main);
  if ('id' in panes) {
    const zoomed = panes;
    const result = zoomLayout(items, zoomed, container, padding, (rect) =>
      zoomedStripRect(zoomed, rect, cfg),
    );
    if (result.unplaced?.length)
      result.unplacedMeasureWidths = measurementWidths(
        items,
        result.unplaced,
        cfg,
        container,
        hinted,
      );
    if (preview) result.isPreview = result.placements.has(preview.insertId);
    return result;
  }

  const { placed: placedItems, unplaced, shut } = panes;

  const usableMain = main - 2 * padding - gap * Math.max(0, placedItems.length - 1);
  const sizes = mainSizes(placedItems, cfg, axis, usableMain, hinted);
  const starts: number[] = [];
  const { lead, spacing, overlapped, free, trailing } = rowSpacing(cfg, sizes, usableMain);

  const seamAt = (
    i: number,
    at: number,
    drawn: Pick<Affordance, 'id' | 'kind' | 'rect' | 'cursor'>,
  ): Affordance => {
    const item = placedItems[i]!;
    const next = placedItems[i + 1]!;
    const neighbor = cfg.resizeMode === 'neighbor';
    const pair = neighbor ? seamPair(placedItems, i, axis) : { lead: i, follow: i + 1 };
    const before = placedItems[pair.lead]!;
    const after = placedItems[pair.follow]!;
    // Justification and overlap can move the seam independently of the pane
    // before it. Keep its origin stable as the row gains or loses slack.
    const reportsOffset = cfg.overflowMode === 'overlap' || (cfg.justify ?? 'start') !== 'start';
    const valueNow = reportsOffset ? at - padding : sizes[pair.lead]!;
    const reach = () =>
      seamBounds(
        items,
        cfg,
        axis,
        container,
        {
          kind: axis === 'x' ? 'resize-x' : 'resize-y',
          childId: item.id,
          beforeId: before.id,
          afterId: after.id,
        },
        valueNow,
      );
    let affects = neighbor ? [before.id, after.id] : [item.id];
    if (trailing) affects = [next.id];
    // A full end-aligned row opens leftward by trading size with panes after
    // the seam.
    if (trailing && free <= PACK_EPSILON && !item.lock?.resize)
      affects = next.lock?.resize ? [item.id] : [item.id, next.id];
    const seam = {
      ...drawn,
      childId: item.id,
      sharedPaint: true,
      affects,
      // What the seam resizes changes as the row fills; the press must not.
      ...(anchorsEnd(cfg) ? { resizeParticipants: [item.id, next.id] } : {}),
    } satisfies Affordance;
    // Which pane a bury takes depends on where the seam stops, so a seam that
    // can bury measures its reach now. Any other measures it when read.
    if (!neighbor || !buryFor(cfg, before, after))
      return withLazyBounds(seam, () => reach().bounds);
    const { bounds, floorBefore, floorAfter } = reach();
    const bury = buryFor(cfg, floorBefore ? before : undefined, floorAfter ? after : undefined);
    if (bury?.action === 'hide' && bounds.atMin && bounds.atMax && floorBefore !== floorAfter) {
      bury.pushAtFixedExtent = true;
    }
    return { ...seam, bounds, ...(bury ? { bury } : {}) };
  };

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
        placedRect(item, { x, y: y + cross.offset, z: 0, w, h: cross.extent }, cfg),
      );
      if (resizable && seamed(item, placedItems[i + 1])) {
        affordances.push(
          seamAt(i, x + w, {
            id: `resize-x-${item.id}`,
            kind: 'resize-x',
            rect: { x: x + w - SEAM_SIZE / 2, y, z: 0, w: SEAM_SIZE, h },
            cursor: 'ew-resize',
          }),
        );
      }
      x += w + (overlapped?.[i] ?? spacing);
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
        placedRect(item, { x: x + cross.offset, y, z: 0, w: cross.extent, h }, cfg),
      );
      if (resizable && seamed(item, placedItems[i + 1])) {
        affordances.push(
          seamAt(i, y + h, {
            id: `resize-y-${item.id}`,
            kind: 'resize-y',
            rect: { x, y: y + h - SEAM_SIZE / 2, z: 0, w, h: SEAM_SIZE },
            cursor: 'ns-resize',
          }),
        );
      }
      y += h + (overlapped?.[i] ?? spacing);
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
        cfg,
      ),
    );
  }
  // A negative gap can leave an earlier pane ending past the last one.
  const rowEnd = starts.reduce((max, at, index) => Math.max(max, at + sizes[index]!), padding);
  affordances.push(
    ...revealHandles(cfg, axis, container, hidden, items, placedItems, starts, rowEnd, affordances),
  );
  const result: LayoutResult<string> = { placements, affordances };
  if (cfg.overflowMode === 'scroll') {
    const sticky = stickTo(placedItems, sizes, axis, padding, spacing, placements, affordances);
    if (sticky.size > 0) result.sticky = sticky;
  }
  splitCoincidentSeams(affordances, axis);
  // Children hold their constraints and the row grows past the container
  // rather than crushing them; say so instead of leaving it to be noticed.
  const trailingExcess = rowEnd + padding - main;
  const leadingExcess = -starts.reduce((leading, at) => Math.min(leading, at), 0);
  if (trailingExcess > PACK_EPSILON || leadingExcess > PACK_EPSILON) {
    const excess = Math.max(0, trailingExcess);
    const leading = leadingExcess > PACK_EPSILON ? leadingExcess : undefined;
    result.overflow =
      axis === 'x'
        ? { w: excess, h: 0, ...(leading === undefined ? {} : { left: leading }) }
        : { w: 0, h: excess, ...(leading === undefined ? {} : { top: leading }) };
  }
  if (unplaced.length > 0) {
    result.unplaced = unplaced;
    result.unplacedMeasureWidths = measurementWidths(items, unplaced, cfg, container, hinted);
  }
  if (preview) result.isPreview = result.placements.has(preview.insertId);
  return result;
}

/**
 * Give every seam that coincides with another, at rest or once both are stuck,
 * its own slice of the band, keeping its logical drag origin. Seams linked
 * through either position share one set of slices, so each has the same slice
 * in both.
 */
function splitCoincidentSeams(affordances: Affordance[], axis: 'x' | 'y'): void {
  const extent = axis === 'x' ? 'w' : 'h';
  const atRest = new Map<number, Affordance[]>();
  const atStuck = new Map<number, Affordance[]>();
  const join = (seam: Affordance, group: Affordance[]) => {
    group.push(seam);
    atRest.set(seam.rect[axis], group);
    const inset = seam.sticky?.[axis];
    if (inset !== undefined) atStuck.set(inset, group);
  };
  for (const seam of affordances) {
    if (seam.reveal) continue;
    const inset = seam.sticky?.[axis];
    const rest = atRest.get(seam.rect[axis]);
    const stuck = inset === undefined ? undefined : atStuck.get(inset);
    const group = rest ?? stuck ?? [];
    if (stuck && stuck !== group) for (const other of stuck) join(other, group);
    join(seam, group);
  }
  const taken = new Map<Affordance[], number>();
  for (const seam of affordances) {
    if (seam.reveal) continue;
    const group = atRest.get(seam.rect[axis])!;
    const count = group.length;
    if (count < 2) continue;
    const index = taken.get(group) ?? 0;
    taken.set(group, index + 1);
    const width = SEAM_SIZE / count;
    const offset = index * width;
    seam.rect = { ...seam.rect, [axis]: seam.rect[axis] + offset, [extent]: width };
    const inset = seam.sticky?.[axis];
    if (inset !== undefined) seam.sticky = { ...seam.sticky, [axis]: inset + offset };
    seam.seamSlice = { index, count };
  }
}
