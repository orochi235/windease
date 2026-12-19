import { arrangementOf } from './focus/arrangement.js';
import { drawnBox, explicitAxis } from './layout/strip/extent.js';
import { turnedExtent, turns } from './layout/turn.js';
import type { LayoutItem, LayoutResult, Size } from './layout-types.js';
import type { Node, NodeHints } from './node.js';
import type { SplitStrict } from './split-types.js';
import type { Store } from './store/index.js';

/** The larger of each axis. */
export function floorOf(...sizes: (Partial<Size> | undefined)[]): Size {
  return {
    w: Math.max(0, ...sizes.map((s) => s?.w ?? 0)),
    h: Math.max(0, ...sizes.map((s) => s?.h ?? 0)),
  };
}

/** The row that tiles `node` in its parent, the one arrangement that turns a child. */
function rowOf(store: Store, node: Node | undefined) {
  const parent = node?.membership && store.truth.getNode(node.membership.parentId);
  const selection = parent && parent.hints?.render !== 'flow' && arrangementOf(store.truth, parent);
  return selection && selection.arranges === 'row' && node && selection.includes(node)
    ? selection
    : undefined;
}

/** What `node`, measured at `natural`, measures from outside its slot: in a row, its turned footprint. */
export function outerNaturalSize(store: Store, node: Node, natural: Size): Size {
  const turn = node.hints?.turn;
  if (!turns(turn) || !rowOf(store, node)) return natural;
  const box = drawnBox({ id: node.id, hints: node.hints!, natural }) ?? natural;
  return turnedExtent(box.w, box.h, turn!);
}

/** The sizing hints that describe a replacement's outer slot. Its limits are not among them: a
 *  container takes those from the panes inside it. */
export function replacementSizingHints(
  store: Store,
  node: Node | undefined,
  strict?: SplitStrict,
): NodeHints | undefined {
  const { preferredSize, minSize, maxSize, aspect, sizing } = node?.hints ?? {};
  const strip = rowOf(store, node);
  const declaredTurn = node?.hints?.turn;
  const turn = strip && Number.isFinite(declaredTurn) ? declaredTurn : undefined;
  const measured = node && strict?.naturalSizes?.get(node.id);
  const outerMin = strict?.minSize ? floorOf(minSize, strict.minSize) : minSize;
  const outerPreferred =
    node && turn !== undefined && measured
      ? (drawnBox({ id: node.id, hints: node.hints!, natural: measured }) ?? preferredSize)
      : sizing && measured
        ? {
            w: sizing.w && Number.isFinite(measured.w) ? measured.w : (preferredSize?.w ?? 0),
            h: sizing.h && Number.isFinite(measured.h) ? measured.h : (preferredSize?.h ?? 0),
          }
        : preferredSize;
  const footprint = (size: Size): Size =>
    turn === undefined ? size : turnedExtent(size.w, size.h, turn);
  const aspectBox =
    aspect !== undefined && aspect > 0 && Number.isFinite(aspect)
      ? footprint({ w: aspect, h: 1 })
      : undefined;
  const intrinsic =
    turn !== undefined &&
    node &&
    strip?.options.crossAlign &&
    strip.options.crossAlign !== 'stretch'
      ? drawnBox({ id: node.id, hints: node.hints!, ...(measured ? { natural: measured } : {}) })
      : undefined;
  const crossShape = intrinsic && footprint(intrinsic);
  if (crossShape && node && strip) {
    const axis = strip.options.axis === 'y' ? 'y' : 'x';
    const key = axis === 'x' ? 'w' : 'h';
    const fixed = explicitAxis({ id: node.id, placement: node.membership?.placement ?? {} }, axis);
    const reserved = Math.max(
      crossShape[key],
      fixed ??
        Math.min(maxSize?.[key] ?? Infinity, Math.max(crossShape[key], outerMin?.[key] ?? 0)),
    );
    crossShape[key] = reserved;
  }
  const effectiveAspect = crossShape
    ? crossShape.w / crossShape.h
    : aspectBox
      ? aspectBox.w / aspectBox.h
      : aspect;
  const outerHints: NodeHints = {
    ...(outerPreferred ? { preferredSize: footprint(outerPreferred) } : {}),
    ...(effectiveAspect === undefined ? {} : { aspect: effectiveAspect }),
    ...(sizing ? { sizing } : {}),
  };

  return Object.keys(outerHints).length ? outerHints : undefined;
}

/** Which axis a split runs out of room on, how much its panes' floors need
 *  there, and how much there is. */
export interface SplitShortfall {
  axis: 'x' | 'y';
  needed: number;
  available: number;
  unit?: 'panes';
}

/** The spacing of the container the new panes land in. */
export interface SplitSpacing {
  gap: number;
  padding: number;
}

const EPSILON = 1e-6;

const extent = (s: Size, axis: 'x' | 'y') => (axis === 'x' ? s.w : s.h);
const other = (axis: 'x' | 'y'): 'x' | 'y' => (axis === 'x' ? 'y' : 'x');

/** Check actual placement after the nominal floors fit. The layout can still
 *  withhold panes, draw them below their floors or extend past the slot. */
export function placementShortfall<Item extends LayoutItem>(
  items: readonly Item[],
  { placements, overflow }: Pick<LayoutResult, 'placements' | 'overflow'>,
  size: Size,
  axis: 'x' | 'y',
  floor = (item: Item, key: keyof Size, _turned: boolean) => item.hints?.minSize?.[key] ?? 0,
  footprintFloor?: (item: Item, key: keyof Size) => number,
): SplitShortfall | null {
  if (placements.size < items.length) {
    return { axis, needed: items.length, available: placements.size, unit: 'panes' };
  }
  for (const item of items) {
    const rect = placements.get(item.id);
    if (!rect) continue;
    const drawn = rect.turn ?? rect;
    for (const a of [axis, other(axis)]) {
      const key = a === 'x' ? 'w' : 'h';
      const needed = floor(item, key, rect.turn !== undefined);
      if (needed > drawn[key] + EPSILON) return { axis: a, needed, available: drawn[key] };
      if (rect.turn && footprintFloor) {
        const extent = footprintFloor(item, key);
        const footprint = turnedExtent(rect.turn.w, rect.turn.h, rect.turn.deg);
        if (extent > footprint[key] + EPSILON) {
          return { axis: a, needed: extent, available: footprint[key] };
        }
      }
    }
  }
  for (const a of [axis, other(axis)]) {
    const key = a === 'x' ? 'w' : 'h';
    const available = size[key];
    let start = 0;
    let end = available;
    for (const rect of placements.values()) {
      start = Math.min(start, rect[a]);
      end = Math.max(end, rect[a] + rect[key]);
    }
    const needed = Math.max(end - start, available + (overflow?.[key] ?? 0));
    if (needed > available + EPSILON) return { axis: a, needed, available };
  }
  return null;
}

/**
 * Whether panes with these floors fit in a row along `axis` of `size`, the way
 * a filled strip lays them out: every floor, plus the gaps and padding, along
 * the axis, and the largest floor across it. Null when they fit.
 */
export function rowShortfall(
  size: Size,
  axis: 'x' | 'y',
  floors: readonly Size[],
  spacing: SplitSpacing,
): SplitShortfall | null {
  const pad = 2 * spacing.padding;
  const along =
    floors.reduce((sum, f) => sum + extent(f, axis), 0) +
    spacing.gap * Math.max(0, floors.length - 1) +
    pad;
  if (along > extent(size, axis) + EPSILON) {
    return { axis, needed: along, available: extent(size, axis) };
  }
  const cross = other(axis);
  const across = Math.max(0, ...floors.map((f) => extent(f, cross))) + pad;
  if (across > extent(size, cross) + EPSILON) {
    return { axis: cross, needed: across, available: extent(size, cross) };
  }
  return null;
}

/** Columns laid along x, each a strip of panes along y, as `direction: 'both'`
 *  builds them. The outer row and its new columns can have different spacing. */
export function columnsShortfall(
  size: Size,
  columns: readonly (readonly Size[])[],
  outer: SplitSpacing,
  inner = outer,
  retained: readonly Size[] = [],
): SplitShortfall | null {
  const pad = 2 * inner.padding;
  const floors = columns.map((col) => ({
    w: Math.max(0, ...col.map((f) => f.w)) + pad,
    h: col.reduce((sum, f) => sum + f.h, 0) + inner.gap * Math.max(0, col.length - 1) + pad,
  }));
  const widest = Math.max(0, ...floors.map((col) => col.w));
  return rowShortfall(
    size,
    'x',
    [...retained, ...floors.map((col) => ({ ...col, w: widest }))],
    outer,
  );
}

/** Equal cells in `cols` columns, as a grid divides its container: the largest
 *  floor needs enough room across all the tracks its pane spans. */
export function gridShortfall(
  size: Size,
  cols: number,
  floors: readonly Size[],
  spacing: SplitSpacing,
  geometry?: {
    rows: number;
    cell?: Partial<Size>;
    spans?: readonly { cols: number; rows: number }[];
    tracked?: Record<'x' | 'y', boolean>;
  },
): SplitShortfall | null {
  const rows = geometry?.rows ?? Math.ceil(floors.length / cols);
  for (const [axis, count] of [
    ['x', cols],
    ['y', rows],
  ] as const) {
    // Explicit and share tracks have unequal extents. Only their laid-out
    // placements can tell whether the panes on this axis fit.
    if (geometry?.tracked?.[axis]) continue;
    const largest = Math.max(
      0,
      ...floors.map((floor, index) => {
        const cell = geometry?.spans?.[index];
        const span = (axis === 'x' ? cell?.cols : cell?.rows) ?? 1;
        return (extent(floor, axis) - spacing.gap * (span - 1)) / span;
      }),
    );
    const fixed = axis === 'x' ? geometry?.cell?.w : geometry?.cell?.h;
    if (fixed !== undefined && largest > fixed + EPSILON) {
      return { axis, needed: largest, available: fixed };
    }
    const needed = (fixed ?? largest) * count + spacing.gap * (count - 1) + 2 * spacing.padding;
    if (needed > extent(size, axis) + EPSILON) {
      return { axis, needed, available: extent(size, axis) };
    }
  }
  return null;
}
