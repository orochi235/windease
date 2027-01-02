import { readRaiseConfig } from '../../container-config.js';
import { CapabilityMissingError } from '../../errors.js';
import { isWithin } from '../../focus/successor.js';
import { desktopStacking } from '../../focus/arrangement.js';
import {
  type AttachedHost,
  type FocusDeparture,
  focusHost,
  focusHosts,
  focusLayoutInputs,
  layoutAdmissions,
  type VisibilityProjection,
} from '../../focus/strategy-visibility.js';
import { observeTransitions, viewOf } from '../../fsm.js';
import { itemSize } from '../../layout/item-place.js';
import { layoutItem } from '../../layout-node-adapter.js';
import type { Node, NodeId } from '../../node.js';
import { paintRankOf } from '../../paint-rank.js';
import { arrangeOrder } from '../../pinning.js';
import { strategyOptions } from '../../same-config.js';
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
  if (refusesFocus(c, id)) return;
  if (target.focus.state !== 'focused' || c.focusedId !== id) handFocusTo(c, id, target.focus);
  if (c.focusedId !== id) return;
  const first = nextRaise(c, id, departure);
  if (!first) return;
  c.store.transact(() => {
    const raised = new Set<NodeId>();
    let next: RaisePlan | undefined = first;
    while (next && c.focusedId === id) {
      raised.add(next.parent.id);
      applyRaise(c, next);
      next = nextRaise(c, id, departure, raised);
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

/** Find the first ancestor where focus would actually raise the branch. */
function nextRaise(
  c: StoreCore,
  id: NodeId,
  departure?: FocusDeparture,
  raised?: ReadonlySet<NodeId>,
): RaisePlan | undefined {
  let child = c.nodes.get(id);
  while (child?.membership) {
    const parent = c.nodes.get(child.membership.parentId);
    if (!parent?.container) break;
    if (!raised?.has(parent.id) && !c.store.truth.isLocked(parent.id, 'arrange')) {
      const plan = planRaise(c, parent, child, 'focus', departure ?? {});
      if (plan) return plan;
    }
    child = parent;
  }
}

type DesktopRanking = NonNullable<ReturnType<typeof desktopStacking>>;
type Ranking = { flow: Array<(child: Node) => boolean> } | { desktops: DesktopRanking[] };

interface RaisePlan {
  parent: Node;
  child: Node;
  order: readonly NodeId[];
  next: readonly NodeId[] | null;
  rank: number | null;
}

/** Resolve admission, stacking, and order visibility before committing either write. */
function planRaise(
  c: StoreCore,
  parent: Node,
  child: Node,
  trigger: 'focus' | 'click' | 'explicit',
  projection?: VisibilityProjection,
): RaisePlan | undefined {
  const { store } = c;
  const order = parent.container?.childOrder;
  if (!order?.includes(child.id)) return undefined;
  const config = parent.container?.config;
  let mode = readRaiseConfig(config);
  const desktops: DesktopRanking[] = [];
  const orderViews: { host: AttachedHost | undefined; floats: boolean }[] = [];
  let ranking: Ranking;
  if (parent.hints?.render === 'flow') {
    ranking = { flow: layoutAdmissions(store, parent) };
  } else {
    ranking = { desktops };
    const preferred = focusHost(store, parent.id);
    let preferredMode: DesktopRanking['mode'];
    let fallbackMode: DesktopRanking['mode'];
    const hosts = focusHosts(store, parent.id);
    for (const host of hosts.length ? hosts : [undefined]) {
      const desktop = desktopStacking(
        store.truth,
        parent,
        child,
        undefined,
        projection?.departing,
        host,
      );
      const inputs = desktop?.inputs ?? focusLayoutInputs(store, parent, undefined, host);
      if (!admitsTo(inputs.includeChild, child)) continue;
      const viewMode = desktop?.mode ?? mode;
      fallbackMode = viewMode ?? fallbackMode;
      if (host === preferred) preferredMode = viewMode;
      if (desktop) {
        desktops.push(desktop);
      } else {
        const float = inputs.strategy?.float;
        orderViews.push({
          host,
          floats:
            float !== undefined &&
            float.floats?.(layoutItem(store.truth, child, inputs), strategyOptions(config)) !==
              false,
        });
      }
    }
    mode = preferredMode ?? fallbackMode ?? mode;
  }
  if (
    trigger !== 'explicit' &&
    mode !== 'click' &&
    !(mode === 'focus' &&
      (trigger === 'focus' ||
        (c.focusedId !== null && isWithin(store.truth, c.focusedId, child.id))))
  )
    return undefined;

  const rank = raisedRank(c, order, child.id, ranking, projection);
  let next: readonly NodeId[] | null = null;
  const orderedViews = desktops.length ? orderViews.filter(({ floats }) => floats) : orderViews;
  if (orderedViews.length) {
    const proposed = raisedOrder(
      c,
      order,
      child.id,
      projection?.removeSlot ? projection.departing : undefined,
    );
    if (
      proposed &&
      (orderedViews.some(({ host }) => {
        const shown = shownChildren(store.truth, parent, { ...projection, host, order: proposed });
        return !shown || shown.has(child.id);
      }) ||
        (projection === undefined &&
          (child.lifecycle.state !== 'visible' ||
            !orderedViews.some(({ host }) => {
              const shown = shownChildren(store.truth, parent, { host });
              return !shown || shown.has(child.id);
            }))))
    )
      next = proposed;
  }
  return rank === null && next === null ? undefined : { parent, child, order, next, rank };
}

/** The rank that puts the pane above its peers across all its views. */
function raisedRank(
  c: StoreCore,
  order: readonly NodeId[],
  id: NodeId,
  ranking: Ranking,
  departure?: Partial<FocusDeparture>,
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
      if (admitsTo(admits, source))
        consider(rankLayer(c, order, source, departure, undefined, admits));
    }
  } else {
    for (const desktop of ranking.desktops)
      consider(rankLayer(c, order, source, departure, desktop));
  }
  return needsRaise ? highest + 1 : null;
}

function rankLayer(
  c: StoreCore,
  order: readonly NodeId[],
  source: Node,
  departure?: Partial<FocusDeparture>,
  desktop?: DesktopRanking,
  admits?: (child: Node) => boolean,
) {
  const stack = desktop?.stack;
  if (desktop && (!stack || isPinned(c.nodes, source.id))) return null;
  const layer = source.membership?.placement.layer === 'top';
  const asItem = (node: Node) => layoutItem(c.store.truth, node, desktop!.inputs);
  const sourceItem = desktop && asItem(source);
  const shaded = desktop && stack && desktop.shaded(stack, source);
  if (sourceItem && !desktop?.projected(source) && !itemSize(sourceItem)) return null;
  const isPeer = (node: Node) => {
    if (!desktop || !stack) return true;
    if ((node.membership?.placement.layer === 'top') !== layer) return false;
    const owner = desktop.owner(node);
    const projected = desktop.projected(node);
    const hiddenShade = owner === undefined && shaded && node.lifecycle.state !== 'visible';
    if (
      !(hiddenShade
        ? projected && stack.holds(node)
        : owner === stack && desktop.shaded(stack, node) === shaded)
    )
      return false;
    if (!desktop.onSamePage(node)) return false;
    if (projected) return true;
    const item = node === source && sourceItem ? sourceItem : asItem(node);
    return itemSize(item) !== null;
  };
  const include = admits ?? desktop?.inputs.includeChild;
  let highest = -Infinity;
  let topRank = -Infinity;
  let top: NodeId | undefined;
  for (const child of order) {
    const node = c.nodes.get(child);
    const departing = child === departure?.departing;
    if (
      (departing && departure?.removeSlot) ||
      !node ||
      node.lifecycle.state === 'destroyed' ||
      !isPeer(node) ||
      !admitsHeldRank(node, include)
    )
      continue;
    const rank = paintRankOf(node);
    highest = Math.max(highest, rank);
    if (!departing && node.lifecycle.state === 'visible' && rank >= topRank) {
      top = child;
      topRank = rank;
    }
  }
  return { top, highest };
}

/** A hidden sibling can return with its rank if this same view would admit it. */
function admitsHeldRank(node: Node, include: ((node: Node) => boolean) | undefined): boolean {
  if (admitsTo(include, node)) return true;
  return (
    node.lifecycle.state === 'hidden' &&
    admitsTo(include, { ...node, lifecycle: viewOf(node.lifecycle, 'visible') })
  );
}

/** Whether a view's filter takes the pane. One that throws counts as taking it, as in
 *  `childrenShowing`, so an app's filter cannot stop a focus handoff or the close behind it. */
function admitsTo(include: ((node: Node) => boolean) | undefined, node: Node): boolean {
  try {
    return include?.(node) !== false;
  } catch (error) {
    trace('store', `raise: includeChild threw for ${node.id}, taken as shown: ${error}`);
    return true;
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

const CLICK_PLAN = Symbol('clickPlan');
type RaiseOptions = MutateOptions & { [CLICK_PLAN]?: RaisePlan };

export function raise(c: StoreCore, id: NodeId, opts?: RaiseOptions): void {
  const child = requireNode(c, id);
  const parentId = child.membership?.parentId;
  if (parentId === undefined) return;
  assertUnlocked(c, parentId, 'arrange', 'raise', opts);
  const parent = c.nodes.get(parentId);
  const plan = parent && (opts?.[CLICK_PLAN] ?? planRaise(c, parent, child, 'explicit'));
  if (plan) applyRaise(c, plan, opts?.force === true);
}

/** Raise a click-enabled child using the same resolved views for mode and placement. */
export function raiseOnClick(store: Store, parentId: NodeId, id: NodeId): void {
  if (store.truth.isLocked(parentId, 'arrange')) return;
  const parent = store.truth.getNode(parentId);
  const child = store.truth.getNode(id);
  if (!parent || child?.membership?.parentId !== parentId) return;
  const plan = planRaise(coreOf(store), parent, child, 'click');
  if (plan) {
    const options: RaiseOptions = { [CLICK_PLAN]: plan };
    store.raise(id, options);
  }
}

function applyRaise(
  c: StoreCore,
  { parent, child, order, next, rank }: RaisePlan,
  force = false,
): void {
  const { id } = child;
  const parentId = parent.id;
  if (rank !== null) {
    applyPlacementPatch(c, id, { rank });
    trace('store', `raise: ${id} in ${parentId} rank → ${rank}`);
  }
  if (!next) return;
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
