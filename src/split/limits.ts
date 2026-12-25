import { NoSpaceError } from '../errors.js';
import { focusLayoutInputs } from '../focus/strategy-visibility.js';
import { layoutStrip } from '../layout/strip/layout.js';
import { layoutItem, limitHints, UNHOSTED } from '../layout-node-adapter.js';
import type { LayoutItem, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { floorOf, type SplitShortfall } from '../split-fit.js';
import type { SplitInput, SplitStrict } from '../split-types.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import type { SplitMode } from './mode.js';

/** A strict split cannot demand more than an existing pane can draw. */
function checkedFloor(
  store: Store,
  id: NodeId,
  operation: string,
  node: Node | undefined,
  minSize: Partial<Size> | undefined,
  axes: readonly ('x' | 'y')[],
): Size {
  const limits = node && limitHints(store.truth, node);
  // A turned pane's floor limits the slot it occupies, as the strip reads it, so it meets the cap
  // in the same units as any other pane's.
  const floor = floorOf(limits?.minSize, minSize);
  for (const axis of axes) {
    const key = axis === 'x' ? 'w' : 'h';
    const max = limits?.maxSize?.[key];
    if (typeof max === 'number' && Number.isFinite(max) && max >= 0 && floor[key] > max) {
      refuse(id, operation, { axis, needed: floor[key], available: max });
    }
  }
  return floor;
}

/** Apply the same strict floor used for admission to an existing pane. */
export function applyStrictFloor(store: Store, id: NodeId, strict: SplitStrict | undefined): void {
  if (strict?.minSize) {
    store.setHints(id, {
      // biome-ignore lint/plugin: this raises the pane's own floor, and writing a derived one would copy it.
      minSize: floorOf(store.truth.getNode(id)?.hints?.minSize, strict.minSize),
    });
  }
}

type SplitLayoutItem = LayoutItem & { requestedFloor?: Partial<Size> };

export type StrictPane = SplitLayoutItem & { hints: { minSize: Size } };

/** What a strict split asks of a pane it keeps, read before the split raises the pane's own floor. */
interface PaneLimits {
  floor: Size;
  requestedFloor?: Partial<Size>;
}

export type StrictLimits = ReadonlyMap<NodeId, PaneLimits>;

/** The floors of `ids`, each raised to `minSize`. Throws for one its own maximum forbids. */
export function paneLimits(
  store: Store,
  id: NodeId,
  operation: string,
  ids: readonly NodeId[],
  minSize: Partial<Size> | undefined,
  axes: readonly ('x' | 'y')[],
): StrictLimits {
  const limits = new Map<NodeId, PaneLimits>();
  for (const pane of ids) {
    const node = store.truth.getNode(pane);
    if (node?.lifecycle.state !== 'visible') {
      if (minSize) checkedFloor(store, id, operation, node, minSize, ['x', 'y']);
      continue;
    }
    const floor = checkedFloor(store, id, operation, node, minSize, axes);
    limits.set(pane, {
      floor,
      ...(minSize ? { requestedFloor: minSize } : {}),
    });
  }
  return limits;
}

/** The visible children `parentId` lays out: its host's `includeChild` can leave some out. */
export function shownChildren(store: Store, parentId: NodeId): Node[] {
  const parent = store.truth.getNode(parentId);
  const includeChild = parent && focusLayoutInputs(store, parent).includeChild;
  return store.truth
    .getChildren(parentId)
    .filter((child) => child.lifecycle.state === 'visible' && includeChild?.(child) !== false);
}

/** Throw when the host drawing `parentId` leaves out one of `panes`, which has no slot then. */
export function assertDrawn(
  store: Store,
  id: NodeId,
  operation: string,
  parentId: NodeId | undefined,
  panes: readonly NodeId[],
  axis: 'x' | 'y',
): void {
  if (parentId === undefined) return;
  const drawn = new Set(shownChildren(store, parentId).map((child) => child.id));
  const visible = panes.filter((pane) => store.truth.getNode(pane)?.lifecycle.state === 'visible');
  const available = visible.filter((pane) => drawn.has(pane)).length;
  if (available < visible.length) {
    refuse(id, operation, { axis, needed: visible.length, available, unit: 'panes' });
  }
}

/** A pane as the finished split holds it, at the floor the split promised. */
export function strictPane(
  store: Store,
  node: Node,
  strict: SplitStrict,
  limits: StrictLimits,
): StrictPane {
  // A strict split is judged by the measurements it was handed, not by whatever is mounted.
  const item = layoutItem(store.truth, node, UNHOSTED, {
    readNatural: () => strict.naturalSizes?.get(node.id),
  });
  const { floor = floorOf(item.hints?.minSize), ...requested } = limits.get(node.id) ?? {};
  return { ...item, hints: { ...item.hints, minSize: floor }, ...requested };
}

export function strictStripLayout(
  items: LayoutItem[],
  size: Size,
  options: Record<string, unknown>,
  hinted?: boolean,
) {
  return layoutStrip(
    { items, container: size, options: { ...options, resizable: false }, state: undefined },
    hinted,
  );
}

export function stripFloor(axis: 'x' | 'y') {
  return (pane: SplitLayoutItem, key: keyof Size) => {
    const collapsed = pane.collapse?.extent;
    // An explicit floor on this split is still part of its admission request.
    const explicit = pane.requestedFloor?.[key] ?? 0;
    if (collapsed === 0) return explicit;
    if (collapsed !== undefined && key === (axis === 'x' ? 'w' : 'h')) return explicit;
    return pane.hints?.minSize?.[key] ?? 0;
  };
}

/** What a strict split owes the panes it keeps. Read before the split. */
export function strictLimits(
  store: Store,
  id: NodeId,
  input: SplitInput,
  mode: SplitMode,
): StrictLimits {
  const root = mode === 'reconfigure';
  const axes: readonly ('x' | 'y')[] =
    input.direction === 'grid'
      ? []
      : [input.direction === 'both' ? (root ? 'x' : 'y') : input.direction];
  return paneLimits(
    store,
    id,
    'split',
    root ? shownChildren(store, id).map((child) => child.id) : [id],
    root ? undefined : input.strict?.minSize,
    axes,
  );
}

export function refuse(id: NodeId, operation: string, short: SplitShortfall): never {
  trace(
    'store',
    `${operation}: ${id} refused, needs ${short.needed} ${short.unit ?? 'px'}, has ${short.available}`,
  );
  throw new NoSpaceError(id, operation, short.axis, short.needed, short.available, short.unit);
}
