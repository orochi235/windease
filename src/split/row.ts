import type { focusLayoutInputs } from '../focus/strategy-visibility.js';
import { layoutInput, layoutRow } from '../layout-node-adapter.js';
import type { LayoutResult, PlacedRect, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import { shownChildren } from '../showing.js';
import {
  placementShortfall,
  rowShortfall,
  type SplitShortfall,
  type SplitSpacing,
} from '../split-fit.js';
import type { SplitStrict } from '../split-types.js';
import type { Store } from '../store/index.js';
import { containerStateFor } from '../tear.js';
import {
  type StrictLimits,
  type StrictPane,
  type StrictView,
  strictContext,
  strictNatural,
  stripFloor,
  withStrictFloor,
} from './limits.js';

/** A parent's whole row, as its own strategy lays it out. */
export interface LaidRow {
  items: StrictPane[];
  layout: Pick<LayoutResult, 'placements' | 'overflow'>;
}

/** Lay out the row `parent` holds now in a container of `size`, as the next render of it would. */
export function layOutRow(
  store: Store,
  parent: Node,
  size: Size,
  strict: SplitStrict,
  limits: StrictLimits,
  inputs: ReturnType<typeof focusLayoutInputs> & {
    strategy: NonNullable<ReturnType<typeof focusLayoutInputs>['strategy']>;
  },
  atViewport = false,
  view?: StrictView,
  slotPanes?: readonly NodeId[],
): LaidRow {
  const { strategy, includeChild, pointer } = inputs;
  const inherited = strictContext(store, parent.id, view);
  const context = {
    ...inherited,
    includeChild,
    natural: atViewport ? inputs.natural : undefined,
    pointer,
    registry: inputs.registry ?? inherited.registry,
  };
  const children =
    slotPanes && store.truth.getChildren(parent.id).filter((child) => slotPanes.includes(child.id));
  const row = layoutRow(store.truth, parent.id, context, {
    ...(children && { children }),
    readNatural: atViewport
      ? (read, id) => strict.naturalSizes?.get(id) ?? read()
      : strictNatural(strict),
  });
  const parentOptions = strategyOptions(parent.container?.config);
  const options = slotPanes ? { ...parentOptions, padding: 0 } : parentOptions;
  const shown =
    slotPanes &&
    strategy.shownChildren &&
    shownChildren(store.truth, parent, {
      strategy,
      host: inputs.host,
      navigation: { drag: context.drag },
    });
  const { items } = row;
  const state = containerStateFor(store.truth, parent.id, strategy, { items, options });
  return {
    items: items.map((item) => withStrictFloor(item, limits)),
    layout:
      shown && slotPanes?.some((id) => !shown.includes(id))
        ? { placements: new Map() }
        : strategy.layout(layoutInput(row, context, { container: size, state, options })),
  };
}

/** How many of `ids` the row leaves out. */
export function withheldShortfall(
  { layout }: LaidRow,
  ids: readonly string[],
  axis: 'x' | 'y',
): SplitShortfall | null {
  const available = ids.filter((id) => layout.placements.has(id)).length;
  return available < ids.length ? { axis, needed: ids.length, available, unit: 'panes' } : null;
}

/** The siblings a row drew among its tiled panes before a split. */
const drawnSiblings = (
  own: readonly string[],
  before: LaidRow,
  tiledBefore: ReadonlySet<string>,
): StrictPane[] =>
  before.items.filter(
    ({ id }) => !own.includes(id) && tiledBefore.has(id) && before.layout.placements.has(id),
  );

/** Whether a flattened split leaves out one of its own panes, or a sibling the row drew `before`. */
export function flattenWithheldShortfall(
  own: readonly string[],
  after: LaidRow,
  before: LaidRow,
  tiled: ReadonlySet<string>,
  tiledBefore: ReadonlySet<string>,
  axis: 'x' | 'y',
): SplitShortfall | null {
  const withheld = withheldShortfall(after, own, axis);
  if (withheld) return withheld;
  const siblings = drawnSiblings(own, before, tiledBefore);
  const available = siblings.filter(
    ({ id }) => tiled.has(id) && after.layout.placements.has(id),
  ).length;
  return available < siblings.length
    ? { axis, needed: siblings.length, available, unit: 'panes' }
    : null;
}

const EPSILON = 1e-6;

/** Whether `rect` gives a pane its floor on `key`. */
const meets = (floor: number, rect: Size, key: keyof Size) => floor <= rect[key] + EPSILON;

/** Check only the new split's panes against the floors in the settled row. */
export function flattenFloorShortfall(
  own: ReadonlySet<string>,
  after: LaidRow,
  axis: 'x' | 'y',
): SplitShortfall | null {
  const floor = stripFloor(axis);
  const axes = axis === 'x' ? (['x', 'y'] as const) : (['y', 'x'] as const);
  for (const pane of after.items) {
    if (!own.has(pane.id)) continue;
    const rect = after.layout.placements.get(pane.id);
    if (!rect) continue;
    for (const axis of axes) {
      const key = axis === 'x' ? 'w' : 'h';
      const needed = floor(pane, key);
      if (!meets(needed, rect, key)) return { axis, needed, available: rect[key] };
    }
  }
  return null;
}

/**
 * Judge a flattened split by the row it leaves, in `area`, the part of the container the row is
 * laid out in. The split's own panes must all be drawn at their floors. A sibling must keep what
 * it had in the row `before`: one already withheld, or already short of its floor, may stay so.
 */
export function rowFlattenShortfall(
  own: readonly NodeId[],
  after: LaidRow,
  before: LaidRow,
  tiled: ReadonlySet<string>,
  tiledBefore: ReadonlySet<string>,
  area: { size: Size; dy: number },
  axis: 'x' | 'y',
  spacing: SplitSpacing,
  scrolls: boolean,
): SplitShortfall | null {
  const padding = rowShortfall(area.size, axis, [], spacing);
  if (padding) return padding;
  const { placements } = after.layout;
  const isOwn = new Set<string>(own);
  const withheld = flattenWithheldShortfall(own, after, before, tiled, tiledBefore, axis);
  if (withheld) return withheld;

  const main = axis === 'x' ? 'w' : 'h';
  const room = area.size[main];
  let start = 0;
  let end = 0;
  const drawn = new Map<string, PlacedRect>();
  let allTiled = true;
  for (const [id, placed] of placements) {
    if (!tiled.has(id)) {
      allTiled = false;
      continue;
    }
    const rect = { ...placed, y: placed.y - area.dy };
    start = Math.min(start, rect[axis]);
    end = Math.max(end, rect[axis] + rect[main]);
    // Overflow across the row is the siblings' own, so only the split's panes are held to it.
    if (isOwn.has(id)) drawn.set(id, rect);
  }
  // Only a scrolling row may run past its edges. A wrapper's margin can take up the overflow its
  // inner row reports, so the rects count too, with the padding due after the last one.
  // A layer outside the row can contribute to the strategy's reported overflow.
  const overflow = allTiled ? after.layout.overflow : undefined;
  const lead = (axis === 'x' ? overflow?.left : overflow?.top) ?? 0;
  const past = Math.max(0, overflow?.[main] ?? 0, end + spacing.padding - room);
  const excess = scrolls ? 0 : past + Math.max(0, lead, -start);
  const short = placementShortfall(
    after.items.filter(({ id }) => isOwn.has(id)),
    { placements: drawn },
    // Along the row every pane counts, below.
    { ...area.size, [main]: Number.POSITIVE_INFINITY },
    axis,
    stripFloor(axis),
  );
  if (short) return short;

  const sibling = siblingFloorShortfall(own, after, before, tiledBefore, axis);
  if (sibling) return sibling;
  return excess > EPSILON ? { axis, needed: room + excess, available: room } : null;
}

/** A sibling that met its floor before the split must still meet it afterward. */
export function siblingFloorShortfall(
  own: readonly NodeId[],
  after: LaidRow,
  before: LaidRow,
  tiledBefore: ReadonlySet<string>,
  axis: 'x' | 'y',
): SplitShortfall | null {
  const [main, cross] = axis === 'x' ? (['w', 'h'] as const) : (['h', 'w'] as const);
  const { placements } = after.layout;
  const was = before.layout.placements;
  const floor = stripFloor(axis);
  const current = new Map(after.items.map((item) => [item.id, item]));
  for (const old of drawnSiblings(own, before, tiledBefore)) {
    const item = current.get(old.id)!;
    const rect = placements.get(old.id)!;
    for (const key of [main, cross]) {
      const needed = floor(item, key);
      if (meets(needed, rect, key) || !meets(floor(old, key), was.get(item.id)!, key)) continue;
      return { axis: key === 'w' ? 'x' : 'y', needed, available: rect[key] };
    }
  }
  return null;
}
