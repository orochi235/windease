import { CapabilityMissingError } from '../../errors.js';
import { desktopArrangement, raiseModeFor } from '../../focus/arrangement.js';
import {
  type FocusDeparture,
  focusLayoutInputs,
  type VisibilityProjection,
} from '../../focus/strategy-visibility.js';
import { observeTransitions } from '../../fsm.js';
import { isIcon } from '../../layout/desktop/place.js';
import { itemSize } from '../../layout/item-place.js';
import { assignedPage } from '../../layout/page.js';
import { layoutContextOf, layoutInput, layoutItem, layoutRow } from '../../layout-node-adapter.js';
import type { Node, NodeId } from '../../node.js';
import { paintOrderFor, paintRankOf } from '../../paint-rank.js';
import { arrangeOrder } from '../../pinning.js';
import { strategyOptions } from '../../same-config.js';
import { shownChildren } from '../../showing.js';
import { containerStateFor } from '../../tear.js';
import { trace } from '../../trace.js';
import { assertUnlocked, requireNode, type StoreCore } from '../core.js';
import { emitReordered } from '../events.js';
import { arrange } from '../move/order.js';
import type { MutateOptions } from '../options.js';
import { raisedIn } from '../participants.js';
import { applyPlacementPatch } from '../patches.js';
import { isPinned } from '../reads.js';
import { markDirty, markGlobalsDirty } from '../transaction.js';
import { writeFocusedId, writeNode } from '../write.js';
import { refusesFocus, rememberFocus } from './succession.js';

/** Focus `id`, raising it where a container on its path says to. `departure` is
 *  what is leaving when focus is being handed on, which a raise must not count. */
export function focusNode(c: StoreCore, id: NodeId, departure?: FocusDeparture): void {
  const target = requireNode(c, id);
  if (!target.focus) {
    throw new CapabilityMissingError(id, 'focus', 'focusNode');
  }
  if (!takesFocus(c, target)) return;
  if (pendingRaises(c, id, departure).length === 0) {
    handFocusTo(c, id, target.focus);
    return;
  }
  const { focus } = target;
  c.store.transact(() => {
    handFocusTo(c, id, focus);
    const raised = new Set<NodeId>();
    while (c.focusedId === id) {
      const next = pendingRaises(c, id, departure).find(([parentId]) => !raised.has(parentId));
      if (!next) break;
      const [parentId, childId] = next;
      raised.add(parentId);
      raiseIn(c, parentId, childId, departure ?? {});
    }
  }, 'raise');
}

export function restoreFocus(c: StoreCore, id: NodeId): void {
  const target = requireNode(c, id);
  if (!target.focus || !takesFocus(c, target)) return;
  trace('store', `restoreFocus: ${id} (no raise)`);
  handFocusTo(c, id, target.focus);
}

/** Whether focusing the node would change anything, and it can hold focus. */
function takesFocus(c: StoreCore, { id, focus }: Node): boolean {
  return !refusesFocus(c, id) && !(focus?.state === 'focused' && c.focusedId === id);
}

function handFocusTo(c: StoreCore, id: NodeId, focus: NonNullable<Node['focus']>): void {
  if (c.focusedId !== id) blurAll(c);
  if (focus.state === 'focused') setFocusedId(c, id);
  else focus.send('focus');
}

/** Every `(container, child)` pair on `id`'s ancestor path whose container
 *  sets `raise` and would actually reorder, innermost first. */
function pendingRaises(c: StoreCore, id: NodeId, departure?: FocusDeparture): [NodeId, NodeId][] {
  const out: [NodeId, NodeId][] = [];
  let child = c.nodes.get(id);
  while (child?.membership) {
    const parentId = child.membership.parentId;
    const parent = c.nodes.get(parentId);
    const container = parent?.container;
    if (!container) break;
    const raise = raiseModeFor(c.store.truth, parent, undefined, child);
    if (
      (raise === 'click' || raise === 'focus') &&
      !c.store.truth.isLocked(parentId, 'arrange') &&
      wouldRaise(c, parentId, container.childOrder, child.id, departure)
    ) {
      out.push([parentId, child.id]);
    }
    child = c.nodes.get(parentId);
  }
  return out;
}

/** Whether raising `id` in `parentId` would change anything. */
function wouldRaise(
  c: StoreCore,
  parentId: NodeId,
  order: readonly NodeId[],
  id: NodeId,
  departure?: FocusDeparture,
): boolean {
  const parent = c.nodes.get(parentId)!;
  const departing = departure?.departing;
  const ranking = rankingFor(c, parent, id);
  return ranking
    ? raisedRank(c, parent, order, id, ranking.desktop, departing) !== null
    : raisedOrder(c, order, id, departure?.removeSlot ? departing : undefined) !== null;
}

/** What stacks `id` by rank: flow, or the desktop inside the parent's strategy. Undefined where
 *  child order stacks it, as for a pane floating over that desktop. */
function rankingFor(
  c: StoreCore,
  parent: Node,
  id: NodeId,
): { desktop: ReturnType<typeof desktopArrangement> } | undefined {
  if (parent.hints?.render === 'flow') return { desktop: undefined };
  const desktop = desktopArrangement(c.store.truth, parent);
  const child = c.nodes.get(id);
  if (!desktop || !child || !desktop.holds(child)) return undefined;
  if (
    desktop.iconRanking &&
    isIcon(child.membership?.placement, desktop.options) &&
    !desktop.iconRanking.holds(child)
  )
    return undefined;
  return { desktop };
}

/** The rank that paints `id` above every sibling in `order`; null when it
 *  already paints on top. */
function raisedRank(
  c: StoreCore,
  parent: Node,
  order: readonly NodeId[],
  id: NodeId,
  desktop: ReturnType<typeof desktopArrangement>,
  departing?: NodeId,
): number | null {
  const source = c.nodes.get(id);
  if (source?.lifecycle.state !== 'visible') return null;
  if (desktop && isPinned(c.nodes, id)) return null;
  const rankOf = (child: NodeId) => paintRankOf(c.nodes.get(child));
  const layer = source.membership?.placement.layer === 'top';
  const context = desktop && layoutContextOf(c.store, parent);
  const layouts = new Map<NodeId, ReturnType<typeof layoutItem>>();
  const asItem = (node: Node) => {
    const prior = layouts.get(node.id);
    if (prior) return prior;
    const item = layoutItem(c.store.truth, node, context!);
    layouts.set(node.id, item);
    return item;
  };
  const icon = (node: Node) => {
    const placement = asItem(node).placement;
    return placement?.icon === true || (desktop!.icons && isIcon(placement, desktop!.options));
  };
  const sourceIcon = desktop && icon(source);
  // An icon the desktop projects from a minimized window is a shade where its icon layer has no
  // room, which only the layout knows.
  const projected = sourceIcon && source.membership?.placement.icon !== true;
  const shades = projected ? shadesOf(c, parent, desktop, departing) : undefined;
  const shaded = shades?.has(id) === true;
  const paged = sourceIcon && !shaded ? desktop?.assignedIcons : desktop?.assigned;
  const sourcePage = paged ? assignedPage(asItem(source)) : undefined;
  if (
    desktop &&
    (context?.includeChild?.(source) === false ||
      (sourceIcon && !shaded
        ? !desktop.iconRanking?.holds(source) || source.membership?.placement.icon === true
        : !itemSize(asItem(source))))
  )
    return null;
  const peers = order.filter((child) => {
    const node = c.nodes.get(child);
    return (
      child !== departing &&
      node !== undefined &&
      node.lifecycle.state !== 'destroyed' &&
      (!desktop ||
        (context?.includeChild?.(node) !== false &&
          desktop.holds(node) &&
          (node.membership?.placement.layer === 'top') === layer &&
          icon(node) === sourceIcon &&
          (!sourceIcon || shaded || desktop.iconRanking?.holds(node)) &&
          // A hidden one can come back as either.
          (!shades || node.lifecycle.state !== 'visible' || shades.has(child) === shaded) &&
          (sourcePage === undefined || assignedPage(asItem(node)) === sourcePage) &&
          ((sourceIcon && !shaded) || itemSize(asItem(node)) !== null)))
    );
  });
  const visible = peers.filter((child) => c.nodes.get(child)?.lifecycle.state === 'visible');
  const top = paintOrderFor(visible, rankOf).at(-1);
  if (top === undefined || top === id) return null;
  // A hidden sibling can return at its existing rank.
  const highest = peers.reduce((rank, child) => Math.max(rank, rankOf(child)), rankOf(top));
  return highest + 1;
}

/** The windows `parent`'s desktop shades for want of room among its icons, as it was last drawn. */
function shadesOf(
  c: StoreCore,
  parent: Node,
  desktop: NonNullable<ReturnType<typeof desktopArrangement>>,
  departing: NodeId | undefined,
): ReadonlySet<string> | undefined {
  const { strategy, viewport, ...context } = focusLayoutInputs(c.store, parent);
  if (!strategy || !viewport) return undefined;
  const view = c.store.truth;
  const row = layoutRow(view, parent.id, context, { departing });
  const options = strategyOptions(parent.container?.config);
  const state = containerStateFor(view, parent.id, strategy, { items: row.items, options });
  try {
    return desktop.shades(() =>
      strategy.layout(layoutInput(row, context, { state, options, container: viewport })),
    );
  } catch (error) {
    trace('store', `raise: ${strategy.name}.layout threw in ${parent.id}: ${error}`);
    return undefined;
  }
}

const toEnd = (order: readonly NodeId[], id: NodeId) => ({ run: [id], at: order.length - 1 });

/** `order` with `id` moved last, routed around other pins; null when a pin
 *  holds `id` or it is already as high as it can go once `departing` has left. */
function raisedOrder(
  c: StoreCore,
  order: readonly NodeId[],
  id: NodeId,
  departing?: NodeId,
): NodeId[] | null {
  const pinned = (child: NodeId) => isPinned(c.nodes, child);
  if (pinned(id)) return null;
  const raisedFrom = (from: readonly NodeId[]) => {
    const next = arrangeOrder(from, toEnd(from, id), pinned);
    return next.indexOf(id) === from.indexOf(id) ? null : next;
  };
  if (departing !== undefined) {
    const staying = arrangeOrder(order, { remove: new Set([departing]) }, pinned);
    if (raisedFrom(staying) === null) return null;
  }
  return raisedFrom(order);
}

export function raise(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const parentId = requireNode(c, id).membership?.parentId;
  if (parentId === undefined) return;
  assertUnlocked(c, parentId, 'arrange', 'raise', opts);
  raiseIn(c, parentId, id, undefined, opts?.force === true);
}

function raiseIn(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  focusProjection?: VisibilityProjection,
  force = false,
): void {
  const parent = c.nodes.get(parentId);
  const order = parent?.container?.childOrder;
  if (!parent || !order?.includes(id)) return;
  const ranking = rankingFor(c, parent, id);
  if (ranking) {
    const rank = raisedRank(c, parent, order, id, ranking.desktop, focusProjection?.departing);
    if (rank === null) return;
    applyPlacementPatch(c, id, { rank });
    trace('store', `raise: ${id} in ${parentId} rank → ${rank} (keeps childOrder)`);
    return;
  }
  const next = raisedOrder(
    c,
    order,
    id,
    focusProjection?.removeSlot ? focusProjection.departing : undefined,
  );
  if (next === null) return;
  {
    const shown = shownChildren(c.store.truth, parent, { ...focusProjection, order: next });
    if (
      shown &&
      !shown.has(id) &&
      (focusProjection !== undefined ||
        (c.nodes.get(id)?.lifecycle.state === 'visible' &&
          shownChildren(c.store.truth, parent)?.has(id)))
    )
      return;
  }
  const fromIndex = order.indexOf(id);
  const toIndex = next.indexOf(id);
  arrange(c, parentId, toEnd(order, id));
  const preservePositions = () => raisedIn(c, parentId, order, force);
  emitReordered(
    c.store.events,
    { parentId, id, fromIndex, toIndex },
    order,
    { raised: true, focusedBefore: null },
    preservePositions,
  );
  trace('store', `raise: ${id} in ${parentId} ${fromIndex} → ${toIndex}`);
}

function setFocusedId(c: StoreCore, id: NodeId | null): void {
  if (c.focusedId === id) return;
  writeFocusedId(c, id);
  markGlobalsDirty(c);
  if (id !== null) rememberFocus(c, id);
}

export function blurAll(c: StoreCore): void {
  if (c.focusedId === null) return;
  const node = c.nodes.get(c.focusedId);
  setFocusedId(c, null);
  if (node?.focus) node.focus.send('blur');
}

/** Reconcile a raw focus transition or a newly registered, already-focused machine. */
export function adoptFocus(
  c: StoreCore,
  id: NodeId,
  focus: NonNullable<Node['focus']>,
  isCurrent: () => boolean,
): void {
  if (c.focusedId === id) return;
  if (refusesFocus(c, id)) {
    focus.send('blur');
    return;
  }
  const previous = c.focusedId === null ? undefined : c.nodes.get(c.focusedId)?.focus;
  writeFocusedId(c, id);
  markGlobalsDirty(c);
  if (previous && previous !== focus) previous.send('blur');
  rememberFocus(c, id);
}

/** Keep the store's focus index synchronized with both its facade and raw machine sends. */
export function observeFocus(c: StoreCore, id: NodeId, focus: NonNullable<Node['focus']>) {
  return observeTransitions(focus, (to, from, _event, announce) => {
    if (!isCurrent()) return;
    const live = c.nodes.get(id);
    if (live?.focus !== focus) return;
    writeNode(c, id, { ...live });

    markDirty(c, id, { machine: { name: 'focus', machine: focus, from } });
    c.store.events.emit('node.transitioned', { id, machine: 'focus', from, to });
    announce();
    if (to === 'focused') adoptFocus(c, id, focus);
    else if (c.focusedId === id) setFocusedId(c, null);
  });
}
