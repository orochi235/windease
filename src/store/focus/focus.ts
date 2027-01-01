import { readRaiseConfig } from '../../container-config.js';
import { CapabilityMissingError } from '../../errors.js';
import { desktopStacking } from '../../focus/arrangement.js';
import {
  type FocusDeparture,
  focusHost,
  focusHosts,
  layoutAdmissions,
  type VisibilityProjection,
} from '../../focus/strategy-visibility.js';
import { observeTransitions } from '../../fsm.js';
import { itemSize } from '../../layout/item-place.js';
import { assignedPage } from '../../layout/page.js';
import { layoutItem } from '../../layout-node-adapter.js';
import type { Node, NodeId } from '../../node.js';
import { paintRankOf } from '../../paint-rank.js';
import { arrangeOrder } from '../../pinning.js';
import { shownChildren } from '../../showing.js';
import { trace } from '../../trace.js';
import { assertUnlocked, coreOf, requireNode, type StoreCore } from '../core.js';
import { emitReordered } from '../events.js';
import { arrange } from '../move/order.js';
import type { MutateOptions } from '../options.js';
import { raisedIn } from '../participants.js';
import { applyPlacementPatch } from '../patches.js';
import { isPinned } from '../reads.js';
import type { Store } from '../store.js';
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
  handFocusTo(c, id, target.focus);
  if (c.focusedId !== id) return;
  const [first] = pendingRaises(c, id, departure);
  if (!first) return;
  c.store.transact(() => {
    const raised = new Set<NodeId>();
    let next: [NodeId, NodeId] | undefined = first;
    while (next && c.focusedId === id) {
      const [parentId, childId] = next;
      raised.add(parentId);
      raiseIn(c, parentId, childId, departure ?? {});
      next = pendingRaises(c, id, departure).find(([parentId]) => !raised.has(parentId));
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
    const ranking = rankingFor(c, parent, child.id, departure?.departing);
    const raise = raiseMode(parent, ranking);
    if (
      (raise === 'click' || raise === 'focus') &&
      !c.store.truth.isLocked(parentId, 'arrange') &&
      wouldRaise(c, container.childOrder, child.id, ranking, departure)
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
  order: readonly NodeId[],
  id: NodeId,
  ranking: ReturnType<typeof rankingFor>,
  departure?: FocusDeparture,
): boolean {
  return ranking
    ? raisedRank(c, order, id, ranking, departure?.departing) !== null
    : raisedOrder(c, order, id, departure?.removeSlot ? departure.departing : undefined) !== null;
}

type DesktopRanking = NonNullable<ReturnType<typeof desktopStacking>>;
type Ranking =
  | { flow: Array<(child: Node) => boolean> }
  | { desktops: DesktopRanking[]; mode: DesktopRanking['mode'] };

/** The views that stack the pane by rank. */
function rankingFor(
  c: StoreCore,
  parent: Node,
  id: NodeId,
  departing?: NodeId,
): Ranking | undefined {
  const store = c.store;
  if (parent.hints?.render === 'flow') return { flow: layoutAdmissions(store, parent) };
  const child = c.nodes.get(id);
  if (!child) return undefined;
  const hosts = focusHosts(store, parent.id);
  const preferred = focusHost(store, parent.id);
  const desktops: DesktopRanking[] = [];
  let mode: DesktopRanking['mode'];
  let hasDesktop = false;
  for (const host of hosts.length ? hosts : [undefined]) {
    const desktop = desktopStacking(store.truth, parent, child, undefined, departing, host);
    if (!desktop) continue;
    hasDesktop = true;
    if (desktop.inputs.includeChild?.(child) === false) continue;
    desktops.push(desktop);
    if (host === preferred) mode = desktop.mode;
  }
  return hasDesktop ? { desktops, mode: mode ?? desktops.at(-1)?.mode } : undefined;
}

function raiseMode(parent: Node, ranking: ReturnType<typeof rankingFor>) {
  return (
    (ranking && 'mode' in ranking ? ranking.mode : undefined) ??
    readRaiseConfig(parent.container?.config)
  );
}

/** The rank that puts the pane above its peers across all its views. */
function raisedRank(
  c: StoreCore,
  order: readonly NodeId[],
  id: NodeId,
  ranking: Ranking,
  departing?: NodeId,
): number | null {
  const source = c.nodes.get(id);
  if (source?.lifecycle.state !== 'visible') return null;
  let highest = -Infinity;
  let needsRaise = false;
  const consider = (layer: ReturnType<typeof rankLayer>) => {
    if (!layer) return;
    highest = Math.max(highest, layer.highest);
    needsRaise ||= layer.top !== undefined && layer.top !== id;
  };
  if ('flow' in ranking) {
    for (const admits of ranking.flow) {
      if (admits(source)) consider(rankLayer(c, order, source, departing, undefined, admits));
    }
  } else {
    for (const desktop of ranking.desktops)
      consider(rankLayer(c, order, source, departing, desktop));
  }
  return needsRaise ? highest + 1 : null;
}

function rankLayer(
  c: StoreCore,
  order: readonly NodeId[],
  source: Node,
  departing?: NodeId,
  desktop?: DesktopRanking,
  admits?: (child: Node) => boolean,
) {
  const stack = desktop?.stack;
  if (desktop && (!stack || isPinned(c.nodes, source.id))) return null;
  const layer = source.membership?.placement.layer === 'top';
  const asItem = (node: Node) => layoutItem(c.store.truth, node, desktop!.inputs);
  const sourceItem = desktop && asItem(source);
  const sourcePage = stack?.assigned && sourceItem ? assignedPage(sourceItem) : undefined;
  const shaded = desktop && stack && desktop.shaded(stack, source);
  if (sourceItem && !desktop?.projected(source) && !itemSize(sourceItem)) return null;
  const isPeer = (node: Node) => {
    if (!desktop || !stack) return true;
    if (
      desktop.inputs.includeChild?.(node) === false ||
      (node.membership?.placement.layer === 'top') !== layer
    )
      return false;
    const owner = desktop.owner(node);
    const projected = desktop.projected(node);
    const hiddenShade = owner === undefined && shaded && node.lifecycle.state !== 'visible';
    if (
      !(hiddenShade
        ? projected && stack.holds(node)
        : owner === stack && desktop.shaded(stack, node) === shaded)
    )
      return false;
    if (projected && sourcePage === undefined) return true;
    const item = node === source && sourceItem ? sourceItem : asItem(node);
    return (
      (sourcePage === undefined || assignedPage(item) === sourcePage) &&
      (projected || itemSize(item) !== null)
    );
  };
  let highest = -Infinity;
  let topRank = -Infinity;
  let top: NodeId | undefined;
  for (const child of order) {
    const node = c.nodes.get(child);
    if (child === departing || !node || node.lifecycle.state === 'destroyed' || !isPeer(node))
      continue;
    const rank = paintRankOf(node);
    const visible = node.lifecycle.state === 'visible';
    const admitted = admits?.(node) !== false;
    // Hidden siblings can return at their held ranks.
    if (admitted || !visible) highest = Math.max(highest, rank);
    if (visible && admitted && rank >= topRank) {
      top = child;
      topRank = rank;
    }
  }
  return { top, highest };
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

const CLICK_RANKING = Symbol('clickRanking');
type RaiseOptions = MutateOptions & { [CLICK_RANKING]?: ReturnType<typeof rankingFor> };

export function raise(c: StoreCore, id: NodeId, opts?: RaiseOptions): void {
  const parentId = requireNode(c, id).membership?.parentId;
  if (parentId === undefined) return;
  assertUnlocked(c, parentId, 'arrange', 'raise', opts);
  raiseIn(c, parentId, id, undefined, opts?.force === true, opts?.[CLICK_RANKING]);
}

/** Raise a click-enabled child using the same resolved layer for mode and rank. */
export function raiseOnClick(store: Store, parentId: NodeId, id: NodeId): void {
  if (store.truth.isLocked(parentId, 'arrange')) return;
  const parent = store.truth.getNode(parentId);
  if (!parent) return;
  const ranking = rankingFor(coreOf(store), parent, id);
  if (raiseMode(parent, ranking) !== 'click') return;
  const options: RaiseOptions | undefined = ranking && { [CLICK_RANKING]: ranking };
  store.raise(id, options);
}

function raiseIn(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  focusProjection?: VisibilityProjection,
  force = false,
  resolved?: ReturnType<typeof rankingFor>,
): void {
  const parent = c.nodes.get(parentId);
  const order = parent?.container?.childOrder;
  if (!parent || !order?.includes(id)) return;
  const ranking = resolved ?? rankingFor(c, parent, id, focusProjection?.departing);
  if (ranking) {
    const rank = raisedRank(c, order, id, ranking, focusProjection?.departing);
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
export function adoptFocus(c: StoreCore, id: NodeId, focus: NonNullable<Node['focus']>): void {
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
export function observeFocus(
  c: StoreCore,
  id: NodeId,
  focus: NonNullable<Node['focus']>,
  isCurrent: () => boolean,
) {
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
