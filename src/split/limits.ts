import { NoSpaceError } from '../errors.js';
import { type AttachedHost, focusLayoutInputs } from '../focus/strategy-visibility.js';
import { layoutStrip } from '../layout/strip/layout.js';
import { type LayoutContext, layoutItem, limitHints, UNHOSTED } from '../layout-node-adapter.js';
import type { LayoutItem, Size } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { floorOf, type SplitShortfall } from '../split-fit.js';
import type { SplitInput, SplitStrict } from '../split-types.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import type { SplitMode } from './mode.js';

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

/** A pane a strict split keeps: the floor its own hints held before the split raised them, which
 *  would lift the cap its children put on it, and the floor the split asks of it, if any. */
interface KeptPane {
  ownFloor: Size | undefined;
  requestedFloor: Size | undefined;
}

export type StrictLimits = ReadonlyMap<NodeId, KeptPane>;

/** The panes a strict split keeps, read before it raises their floors to `requestedFloor`. */
export function paneLimits(
  store: Store,
  ids: readonly NodeId[],
  requestedFloor: Size | undefined,
): StrictLimits {
  // biome-ignore lint/plugin: the pane's own floor is wanted here, without what its children need.
  const ownFloor = (id: NodeId) => store.truth.getNode(id)?.hints?.minSize;
  return new Map(ids.map((id) => [id, { ownFloor: ownFloor(id), requestedFloor }]));
}

/** Throw when a kept pane's floor passes its own cap in the tree the split leaves: along the row's
 *  `axis`, or on both axes for a hidden pane, which no layout will judge. */
export function assertCapsAllow(
  store: Store,
  id: NodeId,
  operation: string,
  axis: 'x' | 'y' | undefined,
  strict: SplitStrict,
  limits: StrictLimits,
  view?: StrictView,
): void {
  for (const [pane, { ownFloor, requestedFloor }] of limits) {
    const node = store.truth.getNode(pane);
    if (!node) continue;
    const visible = node.lifecycle.state === 'visible';
    if (visible ? axis === undefined : !requestedFloor) continue;
    const { minSize: _raised, ...own } = node.hints ?? {};
    const { drag, registry } = strictContext(store, node.membership?.parentId, view);
    const hints = limitHints(
      store.truth,
      { ...node, hints: { ...own, ...(ownFloor && { minSize: ownFloor }) } },
      drag,
      undefined,
      { registry, readNatural: strictNatural(strict) },
    );
    // A turned pane's floor limits the slot it occupies, as the strip reads it, so it meets the
    // cap in the same units as any other pane's.
    const floor = floorOf(hints?.minSize, requestedFloor);
    for (const a of visible ? [axis!] : (['x', 'y'] as const)) {
      const key = a === 'x' ? 'w' : 'h';
      const max = hints?.maxSize?.[key];
      if (typeof max !== 'number' || !Number.isFinite(max) || max < 0 || floor[key] <= max)
        continue;
      // A row draws a held pane at the extent it is held at, whatever its cap.
      if (visible && strictPane(store, node, strict, limits, view).collapse) continue;
      refuse(id, operation, { axis: a, needed: floor[key], available: max });
    }
  }
}

export interface StrictView {
  parentId: NodeId;
  host: AttachedHost;
}

export function viewHost(view: StrictView | undefined, parentId: NodeId) {
  return view?.parentId === parentId ? view.host : undefined;
}

/** The visible children `parentId` lays out: its host's `includeChild` can leave some out. */
export function shownChildren(store: Store, parentId: NodeId, view?: StrictView): Node[] {
  const parent = store.truth.getNode(parentId);
  const includeChild =
    parent && focusLayoutInputs(store, parent, undefined, viewHost(view, parentId)).includeChild;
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
  view?: StrictView,
): void {
  if (parentId === undefined) return;
  const drawn = new Set(shownChildren(store, parentId, view).map((child) => child.id));
  const visible = panes.filter((pane) => store.truth.getNode(pane)?.lifecycle.state === 'visible');
  const available = visible.filter((pane) => drawn.has(pane)).length;
  if (available < visible.length) {
    refuse(id, operation, { axis, needed: visible.length, available, unit: 'panes' });
  }
}

/** What a strict split lays the panes of `parentId` out with: the drag their row is drawn under, so
 *  a container held open for it is held here too. A wrapper nothing draws yet is under the drag of
 *  the nearest container that is drawn. */
export function strictContext(
  store: Store,
  parentId: NodeId | undefined,
  view?: StrictView,
): LayoutContext & { host?: AttachedHost | undefined } {
  let parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
  while (parent) {
    const { host, noted, drag, registry } = focusLayoutInputs(
      store,
      parent,
      undefined,
      viewHost(view, parent.id),
    );
    if (host || noted) return { ...UNHOSTED, drag, registry, host };
    parent = store.truth.getParent(parent.id);
  }
  return UNHOSTED;
}

/** A strict split is judged by the measurements it was handed, not by whatever is mounted. */
export const strictNatural =
  ({ naturalSizes }: SplitStrict) =>
  (_mounted: unknown, id: NodeId): Size | undefined =>
    naturalSizes?.get(id);

/** `item` at the floor the split promised. */
export function withStrictFloor(item: LayoutItem, limits: StrictLimits): StrictPane {
  const requestedFloor = limits.get(item.id as NodeId)?.requestedFloor;
  const minSize = floorOf(item.hints?.minSize, requestedFloor);
  return { ...item, hints: { ...item.hints, minSize }, ...(requestedFloor && { requestedFloor }) };
}

/** A pane as the finished split holds it, at the floor the split promised. */
export function strictPane(
  store: Store,
  node: Node,
  strict: SplitStrict,
  limits: StrictLimits,
  view?: StrictView,
): StrictPane {
  const context = strictContext(store, node.membership?.parentId, view);
  const item = layoutItem(store.truth, node, context, { readNatural: strictNatural(strict) });
  return withStrictFloor(item, limits);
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
  return mode === 'reconfigure'
    ? paneLimits(
        store,
        shownChildren(store, id).map((child) => child.id),
        undefined,
      )
    : paneLimits(store, [id], input.strict?.minSize);
}

export function refuse(id: NodeId, operation: string, short: SplitShortfall): never {
  trace(
    'store',
    `${operation}: ${id} refused, needs ${short.needed} ${short.unit ?? 'px'}, has ${short.available}`,
  );
  throw new NoSpaceError(id, operation, short.axis, short.needed, short.available, short.unit);
}
