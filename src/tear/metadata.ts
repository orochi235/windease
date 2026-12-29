import { hasDesktopLayout } from '../layout/desktop/strategy.js';
import {
  discardDesktopZoom,
  SHADE_POSITION_KEY,
  ZOOM_RECORD_KEY,
} from '../layout/desktop-controls.js';
import {
  type FloatSizeRecord,
  floatOwnsSize,
  readFloatSizeRecord,
  sameSize,
} from '../layout/float-size-record.js';
import { innerLayer } from '../layout/page.js';
import { placementOf, withPlacement } from '../layout/placement-of.js';
import { layoutContextOf, layoutItem } from '../layout-node-adapter.js';
import type { LayoutItem, Size } from '../layout-types.js';
import type { Node, NodeHints, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import { assertUnlocked, coreOf } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import type { AnyStrategy } from './types.js';

/** Whether a desktop lays out some of this strategy's children, at any depth of wrapping. */
function reachesDesktop(strategy: object): boolean {
  for (let layer: object | undefined = strategy; layer; layer = innerLayer(layer))
    if (hasDesktopLayout(layer)) return true;
  return false;
}

/** The patch that takes a desktop's zoom off a child of `strategy`, empty when it has none,
 *  and the placement it leaves. */
export function withoutZoom(
  strategy: AnyStrategy | undefined,
  held: Readonly<Record<string, unknown>>,
): { patch: Record<string, unknown>; placement: Readonly<Record<string, unknown>> } {
  if (
    !strategy ||
    (held[ZOOM_RECORD_KEY] === undefined && held[SHADE_POSITION_KEY] === undefined) ||
    !reachesDesktop(strategy)
  )
    return { patch: {}, placement: held };
  const patch = discardDesktopZoom(held);
  return { patch, placement: { ...held, ...patch } };
}

/** `item` as `strategy` will lay it out once its zoom is off. */
export function unzoomedItem(strategy: AnyStrategy | undefined, item: LayoutItem): LayoutItem {
  const { patch } = withoutZoom(strategy, placementOf(item));
  return Object.keys(patch).length > 0 ? withPlacement(item, patch) : item;
}

/** Which of a float hook's keys hold values that floating still owns. */
export function floatWrittenKeys(
  keys: readonly string[],
  placement: Readonly<Record<string, unknown>>,
  record: FloatSizeRecord | undefined,
): string[] {
  return keys.filter(
    (key) => Object.hasOwn(placement, key) && (key !== 'size' || floatOwnsSize(placement, record)),
  );
}

/** The same placement and preferred-size cleanup used by dockNode. */
export function dockPlacementFor(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
  inPlace = false,
): { patch: Record<string, unknown>; record: FloatSizeRecord | undefined } {
  const hook = from?.float;
  const held = store.truth.getNode(id)?.membership?.placement ?? {};
  const { patch, placement } = withoutZoom(from, held);
  const saved = hook ? readFloatSizeRecord(placement) : undefined;
  for (const key of floatWrittenKeys(hook?.keys ?? [], placement, saved?.record)) {
    if (!inPlace || key !== 'page') patch[key] = undefined;
  }
  if (saved) {
    patch[saved.key] = undefined;
    if (
      (placement.size === undefined || ('size' in patch && patch.size === undefined)) &&
      saved.record.priorPlacementSize !== undefined
    ) {
      patch.size = saved.record.priorPlacementSize;
    }
  }
  return { patch, record: saved?.record };
}

/** The strategy floating `id` that a drop into `stack` docks it from: `from`, when the stack
 *  takes the pane as a tab once what floating wrote is cleaned off. A pane its wrapper goes on
 *  drawing as a window keeps its place, and one that is a tab of `stackId` already only moves
 *  among them. Leave `stackId` out for a stack the drop is about to create. */
export function dockingInto(
  store: Store,
  id: NodeId,
  from: AnyStrategy | undefined,
  stack: { filtersTabs: boolean; takesTab(child: Node): boolean },
  stackId?: NodeId,
): AnyStrategy | undefined {
  const pane = store.truth.getNode(id);
  const membership = pane?.membership;
  if (!from || !membership) return undefined;
  if (membership.parentId === stackId && stack.takesTab(pane)) return undefined;
  if (!stack.filtersTabs) return from;
  const placement = { ...membership.placement };
  for (const [key, value] of Object.entries(
    dockPlacementFor(store, id, from, membership.parentId === stackId).patch,
  )) {
    if (value === undefined) delete placement[key];
    else placement[key] = value;
  }
  const parentId = stackId ?? membership.parentId;
  return stack.takesTab({ ...pane, membership: { ...membership, parentId, placement } })
    ? from
    : undefined;
}

export function carriesFloat(
  keys: readonly string[],
  placement: Readonly<Record<string, unknown>>,
) {
  return (
    readFloatSizeRecord(placement) !== undefined ||
    // A fixed size with no record is the pane's own.
    keys.some((key) => key !== 'page' && key !== 'size' && Object.hasOwn(placement, key))
  );
}

/** Whether floating holds anything for a child. A strategy that also tiles may never have
 *  placed this one, and then has nothing of it to release. */
export function holdsFloat(
  strategy: AnyStrategy,
  placement: Readonly<Record<string, unknown>>,
  item: () => LayoutItem,
  options: Record<string, unknown>,
): boolean {
  const { float } = strategy;
  if (!float) return false;
  // An authored desktop icon can have coordinates of its own. A minimized window or an icon
  // with a float size record still owns float placement.
  const ownsCoordinates =
    placement.icon === true &&
    placement.minimized !== true &&
    !readFloatSizeRecord(placement) &&
    reachesDesktop(strategy);
  return (
    (!ownsCoordinates && carriesFloat(float.keys, placement)) ||
    float.floats?.(item(), options) !== false
  );
}

/** The supplied source strategy, provided it has float placement or state to clear. */
export function ownedFloatSource(
  store: Store,
  id: NodeId,
  strategy: AnyStrategy | undefined,
): AnyStrategy | undefined {
  if (!strategy?.float) return undefined;
  const pane = store.truth.getNode(id);
  const parent = store.truth.getParent(id);
  if (!pane?.membership || !parent?.container) return undefined;
  return holdsFloat(
    strategy,
    pane.membership.placement,
    () => layoutItem(store.truth, pane, layoutContextOf(store, parent)),
    strategyOptions(parent.container.config),
  )
    ? strategy
    : undefined;
}

/** Preferred size a dock actually gives back, if it still owns that size. */
export function dockPreferredSize(
  store: Store,
  id: NodeId,
  record: FloatSizeRecord | undefined,
): Size | null | undefined {
  return record?.wrote && sameSize(store.truth.getNode(id)?.hints?.preferredSize, record.wrote)
    ? record.prior
    : undefined;
}

/** Refuse a dock the pane's own locks forbid. Giving back its preferred size resizes it, as
 *  giving back a fixed one does. */
export function assertDockUnlocked(
  store: Store,
  id: NodeId,
  { patch, record }: ReturnType<typeof dockPlacementFor>,
  opts: MutateOptions | undefined,
): void {
  if (Object.keys(patch).length > 0) store.assertPlacementPatch(id, patch, opts);
  const restored = dockPreferredSize(store, id, record);
  if (restored !== undefined && (restored === null || !sameSize(restored, record?.wrote)))
    assertUnlocked(coreOf(store), id, 'resize', 'dockNode', opts);
}

/** The source hints a wrapper should inherit when the source docks inside it. */
export function dockedWrapperHints(
  store: Store,
  id: NodeId,
  from?: AnyStrategy,
): NodeHints | undefined {
  const hints = store.truth.getNode(id)?.hints;
  if (!from?.float) return hints;
  const { record } = dockPlacementFor(store, id, from);
  const restored = dockPreferredSize(store, id, record);
  if (restored === undefined) return hints;
  const { preferredSize: _floated, ...rest } = hints ?? {};
  return restored === null ? rest : { ...rest, preferredSize: restored };
}
