import { zoomIsOpenIn } from '../../collapse.js';
import { LockedError } from '../../errors.js';
import { effectiveStack } from '../../focus/arrangement.js';
import { containerStrategy } from '../../focus/strategy-visibility.js';
import { viewOf } from '../../fsm.js';
import type { LifecycleState } from '../../machines/lifecycle.js';
import type { LifecycleCap, Node, NodeId } from '../../node.js';
import { strategyOptions } from '../../same-config.js';
import { trace } from '../../trace.js';
import {
  type captureArrivalSelection,
  prepareTabSelection,
  selectArrival,
  selectionWrite,
  writeTabSelection,
} from '../container.js';
import {
  configKey,
  isBeingRemoved,
  isDescendantOf,
  isLiveResident,
  isSameRecord,
  type RecordRef,
  type StoreCore,
} from '../core.js';
import { effectiveStackActive, recentAfter, stackFallback } from '../fallback.js';
import { clearDepartedFocus, rememberFocus, succeedFocusLeaving } from '../focus/succession.js';
import { frontRecentTab } from '../recent-tabs.js';
import type { StoreView } from '../view.js';
import { writeIdentity } from '../write.js';

/**
 * Repair what a structural change disturbed, once, after the last node has
 * landed. Run per node inside a batch these interfere: the source dissolving
 * on node three invalidates the parent node four was about to leave.
 *
 * Only a parent something was *removed* from can coalesce — a destination
 * that just gained a child holding one child is a group mid-construction,
 * which `split` builds and must not have dissolved underneath it.
 */
export function settle(
  c: StoreCore,
  scope: {
    /** Read before any hook ran, which can have put another record under the ID. */
    removedFrom: readonly RecordRef[];
    moved: readonly NodeId[];
    keepSource?: ReadonlySet<NodeId> | undefined;
  },
): void {
  // Containers that have lost a child. Pruning one can take a child from another, which a hook
  // may have put anywhere.
  const pending = new Map<LifecycleCap, NodeId>();
  const lost = ({ id, lifecycle }: RecordRef) => pending.set(lifecycle, id);
  for (const source of scope.removedFrom) {
    if (!isSameRecord(c, source.id, source.lifecycle)) continue;
    clearDepartedFocus(c, source.id);
    lost(source);
  }
  while (pending.size > 0) {
    // Descendants first, so every affected branch is done before an ancestor's turn.
    let next: { id: NodeId; lifecycle: LifecycleCap; depth: number } | undefined;
    for (const [lifecycle, id] of pending) {
      if (!isSameRecord(c, id, lifecycle) || scope.keepSource?.has(id)) {
        pending.delete(lifecycle);
        continue;
      }
      const depth = pending.size === 1 ? 0 : c.store.truth.getAncestors(id).length;
      if (!next || depth >= next.depth) next = { id, lifecycle, depth };
    }
    if (!next) break;
    pending.delete(next.lifecycle);
    coalesceParent(c, next.id, { afterLoss: lost });
  }

  const focused = c.focusedId;
  if (
    focused !== null &&
    scope.moved.some((id) => id === focused || isDescendantOf(c, focused, id))
  ) {
    const blocker = c.store.truth
      .getAncestors(focused)
      .find(({ lifecycle }) => lifecycle.state === 'hidden' || lifecycle.state === 'destroyed');
    const state = blocker?.lifecycle.state;
    if (blocker && (state === 'hidden' || state === 'destroyed')) {
      succeedFocusLeaving(c, blocker.id, state);
    } else {
      rememberFocus(c, focused);
    }
  }
}

/**
 * Collapse `parentId` if it is an `autoUnsplit` container a removal has just
 * left holding exactly one child: the survivor is lifted into the
 * grandparent and this node destroyed.
 *
 * Fires only on that transition, not on any container that happens to hold
 * one child — otherwise a group could never be built up a child at a time.
 * It does not cascade: `unsplit` replaces the group with its survivor, so the
 * grandparent's child count is unchanged. Only a hook that takes another child
 * from the grandparent meanwhile has it settled too, once the group is gone.
 *
 * An `autoPrune` container left with none is removed instead, and that can
 * cascade: its parent has lost a child.
 *
 * Silent when a lock forbids it. The caller removed a node; a lock on the
 * group must not turn that into a failed removal.
 */
export function coalesceParent(
  c: StoreCore,
  parentId: NodeId,
  {
    departed,
    afterLoss = (parent) => coalesceParent(c, parent.id),
  }: {
    /** The child whose removal this answers. */
    departed?: LifecycleCap;
    /** Settles a container this takes a child from, in place of doing it at once. */
    afterLoss?: (parent: RecordRef) => void;
  } = {},
): void {
  const node = c.nodes.get(parentId);
  const role = node && c.coalescing.get(node.lifecycle);
  if (role) {
    // `unsplit` unregisters the group, which re-enters here for its parent. That group gave its
    // slot to its survivor; any other child a hook removes meanwhile is a loss of its own.
    const dissolved = departed !== undefined && c.coalescing.get(departed) === 'dissolving';
    if (role === 'slot' && !dissolved && node) {
      writeIdentity(c, owedCoalescence, node.lifecycle, {});
    }
    return;
  }
  const container = node?.container;
  // A root has no grandparent to lift into, nor a parent to be removed from.
  if (!node?.membership || !container) return;
  // What is left in a branch being removed goes with it.
  if (isBeingRemoved(c, parentId)) return;
  const grandparent = c.nodes.get(node.membership.parentId);
  if (container.childOrder.length === 0 && container.autoPrune) {
    if (!node.lock?.destroy && grandparent && !grandparent.lock?.arrange) {
      prune(c, parentId, grandparent, afterLoss);
    }
    return;
  }
  if (!container.autoUnsplit || container.childOrder.length !== 1) return;
  const survivor = c.nodes.get(container.childOrder[0]!);
  if (!survivor || survivor.lifecycle.state === 'destroyed') return;
  // A structural operation can bypass its own locks. That does not grant
  // permission to dissolve another group or rearrange its parent as an
  // automatic side effect.
  if (
    node.lock?.destroy ||
    node.lock?.dragOut ||
    !grandparent?.container ||
    grandparent.lifecycle.state === 'destroyed' ||
    grandparent.lock?.arrange
  )
    return;
  const unsplit = () => c.store.unsplit(parentId);
  if (!duringCoalescence(c, parentId, grandparent.id, unsplit, 'autoUnsplit')) return;
  if (takeOwed(c, grandparent)) afterLoss(grandparent);
}

/** Containers that lost a child while a group in them gave up its slot, and settle after it. */
const owedCoalescence = new WeakMap<LifecycleCap, object>();

/** Whether `parent` lost a child of its own while its group dissolved, once no such group is left. */
function takeOwed(c: StoreCore, { id, lifecycle }: RecordRef): boolean {
  if (c.coalescing.has(lifecycle) || !owedCoalescence.has(lifecycle)) return false;
  writeIdentity(c, owedCoalescence, lifecycle, undefined);
  return isSameRecord(c, id, lifecycle);
}

/** Remove an emptied `autoPrune` container, then settle the parent it left,
 *  which may now unsplit or be emptied in turn. */
function prune(
  c: StoreCore,
  id: NodeId,
  parent: RecordRef,
  afterLoss: (parent: RecordRef) => void,
): void {
  c.store.transact(() => {
    if (!duringCoalescence(c, id, parent.id, () => c.store.unregisterNode(id), 'autoPrune')) return;
    trace('store', `autoPrune: removed emptied ${id} from ${parent.id}`);
    takeOwed(c, parent);
    if (isSameRecord(c, parent.id, parent.lifecycle)) afterLoss(parent);
  }, 'autoPrune');
}

/** Suppress recursive work on the same group and its replacement slot. */
function duringCoalescence(
  c: StoreCore,
  id: NodeId,
  parentId: NodeId,
  apply: () => void,
  operation: 'autoPrune' | 'autoUnsplit',
): boolean {
  const added: LifecycleCap[] = [];
  const suppress = (key: LifecycleCap | undefined, role: 'dissolving' | 'slot') => {
    if (!key || c.coalescing.has(key)) return;
    c.coalescing.set(key, role);
    added.push(key);
  };
  suppress(c.nodes.get(id)?.lifecycle, 'dissolving');
  suppress(c.nodes.get(parentId)?.lifecycle, 'slot');
  try {
    apply();
    return true;
  } catch (error) {
    if (!(error instanceof LockedError)) throw error;
    trace('store', `${operation}: ${id} refused (${error.axis})`);
    return false;
  } finally {
    for (const key of added) c.coalescing.delete(key);
  }
}

/** How a child stood in its container before it left. A mounted arrival may already hold selection. */
type Standing = 'shown' | 'mounted' | 'excluded';

/** Children about to leave a container, with what it showed until then. */
export interface Departure {
  readonly selection: object | undefined;
  readonly standings: ReadonlyMap<NodeId, { lifecycle: LifecycleCap; standing: Standing }>;
  /** The tab showing before any departure writes or hooks. */
  readonly from: NodeId | undefined;
}

/** A container whose strategy only its renderer can name. It may turn out to be a stack, so its
 *  declared selection is kept in step until a renderer mounts. */
function unnamedSelection(view: StoreView, parent: Node) {
  const config = parent.container?.config;
  if (
    parent.hints?.render === 'flow' ||
    configKey(config, 'activeId') === undefined ||
    containerStrategy(view.store, parent)
  )
    return undefined;
  return {
    drawn: undefined,
    options: strategyOptions(config),
    includes: (_child: Node) => true,
    members: (children: readonly Node[]): ReadonlySet<string> =>
      new Set(children.map(({ id }) => id)),
    patch: (delta: Record<string, unknown>) => delta,
  };
}

/** The tab selection a departure from `parent` can change. A strategy known not to be a stack owns
 *  its `activeId`, and has none. */
function tabSelection(view: StoreView, parent: Node) {
  const stack = effectiveStack(view, parent);
  return stack ? { ...stack, drawn: stack } : unnamedSelection(view, parent);
}

function asSelectable(child: Node, state: LifecycleState): Node | undefined {
  if (state !== 'visible' && state !== 'mounted') return undefined;
  return child.lifecycle.state === 'visible'
    ? child
    : { ...child, lifecycle: viewOf(child.lifecycle, 'visible') };
}

/** What `leaving` stood for in `parent`, read before a pane loses its placement. A host can filter
 *  its children by whether they are visible, so it is asked about each as shown. */
export function captureStandings(
  view: StoreView,
  parent: Node,
  leaving: readonly Node[],
  stateBefore = (child: Node) => view.stateOf(child.lifecycle),
): Departure {
  return readStandings(view, parent, leaving, tabSelection(view, parent), stateBefore);
}

/** Before a cascade detaches a child, retain tab history only for rows with a selection. */
export function captureCascadeStandings(
  view: StoreView,
  parent: Node,
  child: Node,
): Departure | undefined {
  const stack = tabSelection(view, parent);
  if (!stack) return undefined;
  return readStandings(view, parent, [child], stack);
}

function readStandings(
  view: StoreView,
  parent: Node,
  leaving: readonly Node[],
  stack: ReturnType<typeof tabSelection>,
  stateBefore = (child: Node) => view.stateOf(child.lifecycle),
): Departure {
  const selection = selectionWrite(parent.lifecycle);
  const standings = new Map<NodeId, { lifecycle: LifecycleCap; standing: Standing }>();
  const shown = new Map<NodeId, Node>();
  for (const child of leaving) {
    const state = stateBefore(child);
    const asShown = asSelectable(child, state);
    if (asShown && state === 'visible') shown.set(child.id, asShown);
    standings.set(child.id, {
      lifecycle: child.lifecycle,
      standing:
        !asShown || (stack && !stack.includes(asShown))
          ? 'excluded'
          : state === 'visible'
            ? 'shown'
            : 'mounted',
    });
  }
  if (!stack || configKey(stack.options, 'fallback') === undefined)
    return { selection, standings, from: undefined };
  const children = (parent.container?.childOrder ?? []).flatMap((id) => {
    if (standings.has(id)) return shown.get(id) ?? [];
    const child = view.getNode(id);
    return child && view.stateOf(child.lifecycle) === 'visible' ? child : [];
  });
  const tabs = stack.members(children);
  const named = configKey(stack.options, 'activeId') as NodeId | undefined;
  if (!stack.drawn) {
    const from =
      named !== undefined && standings.get(named)?.standing !== 'excluded' ? named : undefined;
    return { selection, standings, from };
  }
  const order = parent.container?.childOrder ?? [];
  const zoomOpen = zoomIsOpenIn(view, parent.id);
  const wasTab = (id: NodeId) => {
    const standing = standings.get(id)?.standing;
    return standing === 'mounted' ? id === named : tabs.has(id);
  };
  // Views can filter out different children, so ask one that draws the selected tab.
  const active = named && (shown.get(named) ?? view.getNode(named));
  const drawing = active ? stack.drawn.selectIncluded(active) : undefined;
  const drawn = frontRecentTab(
    view,
    parent,
    drawing?.host ?? stack.host,
    drawing?.arrangement ?? stack.drawn,
  );
  const effective = effectiveStackActive(stack.options, order, wasTab, zoomOpen);
  // A mounted arrival may already be named even before a host can draw it.
  const namedArrival = named !== undefined && standings.get(named)?.standing === 'mounted';
  return { selection, standings, from: namedArrival ? effective : (drawn ?? effective) };
}

/**
 * Container config `fallback`: when the stack's active child is among those that
 * left or were hidden (`departed`), activate its nearest visible neighbor in
 * `siblings` (the order before they left) — after it for `'next'`, before it for
 * `'prev'`, falling to the other side at an end. `'first'` clears `activeId`,
 * which a stack reads as its first child. `'recent'` goes back to the child shown
 * before it. Without the key, or with nothing shown before, the stale id stays.
 *
 * `source` is the parent as read before any hook ran: one a hook registered in its place lost
 * nothing. A pane a hook moved back has not left either.
 */
export function fallback(
  c: StoreCore,
  source: RecordRef,
  left: Departure,
  siblings: readonly NodeId[],
  reason: 'unregistered' | 'hidden' | 'moved',
): void {
  const parentId = source.id;
  const parent = c.nodes.get(parentId);
  if (!parent || !isSameRecord(c, parentId, source.lifecycle)) return;
  const stack = tabSelection(c.store.truth, parent);
  if (!stack) return;
  const returned = (id: NodeId) => {
    const tab = c.nodes.get(id);
    if (
      !tab ||
      tab.lifecycle !== left.standings.get(id)?.lifecycle ||
      !isLiveResident(c, tab, source)
    )
      return false;
    const asShown = asSelectable(tab, tab.lifecycle.state);
    return asShown !== undefined && stack.includes(asShown);
  };
  // A hidden pane, or one being unregistered, is still a child here.
  const departed =
    reason === 'moved' && [...left.standings.keys()].some(returned)
      ? { ...left, standings: new Map([...left.standings].filter(([id]) => !returned(id))) }
      : left;
  if (departed.standings.size === 0) return;
  if (selectionWrite(parent.lifecycle) !== left.selection) {
    const named = configKey(stack.options, 'activeId') as NodeId | undefined;
    const tab = named === undefined ? undefined : c.nodes.get(named);
    if (
      tab?.membership?.parentId === parentId &&
      tab.lifecycle.state !== 'destroyed' &&
      departed.standings.get(tab.id)?.lifecycle !== tab.lifecycle
    )
      return;
  }
  const departing = new Set(
    c.focusDepartures.flatMap(({ departing, lifecycle }) =>
      isSameRecord(c, departing, lifecycle) ? [departing] : [],
    ),
  );
  const captured = c.recentTabChanges?.get(parentId);
  const priorTab = captured?.lifecycle === parent.lifecycle ? captured.tab : undefined;
  const selection = departureSelection(
    c.store.truth,
    parent,
    departed,
    siblings,
    departing,
    priorTab,
  );
  if (!selection) return;
  writeTabSelection(c, parent, selection, { automatic: true });
  trace(
    'store',
    `fallback: ${selection.from} → ${selection.activeId ?? '(first)'} in ${parentId} (${selection.mode}, ${reason})`,
  );
}

/** The same stack fallback calculation for settled and prospective departures: which of the
 *  departed was selected, and what takes its place. `departing` are nodes
 *  a removal still under way will take, which cannot. */
export function departureSelection(
  view: StoreView,
  parent: Node,
  { standings, from }: Departure,
  siblings: readonly NodeId[],
  departing: ReadonlySet<NodeId>,
  priorTab?: NodeId,
) {
  const container = parent.container;
  if (!container || from === undefined || !standings.has(from)) return undefined;
  const stack = tabSelection(view, parent);
  if (!stack) return undefined;
  const config = stack.options;
  // A pager clamps to the pages left, so the tabs to choose from are those without the departing.
  const children = container.childOrder.flatMap((child) => {
    const node = departing.has(child) ? undefined : view.getNode(child);
    return node &&
      standings.get(child)?.lifecycle !== node.lifecycle &&
      view.stateOf(node.lifecycle) === 'visible'
      ? [node]
      : [];
  });
  const members = stack.members(children);
  const visible = new Set(children.flatMap(({ id }) => (members.has(id) ? [id] : [])));
  const recent =
    configKey(config, 'fallback') === 'recent' && priorTab !== undefined && visible.has(priorTab)
      ? recentAfter(container.recentIds, priorTab, from)
      : container.recentIds;
  const selection = stackFallback(config, from, siblings, visible, from, recent);
  if (!selection) return undefined;
  const activeId = selection.activeId ?? visible.values().next().value;
  const child = activeId === undefined ? undefined : view.getNode(activeId);
  const drawing =
    (child && stack.drawn?.selectIncluded(child)) ??
    (stack.drawn && { arrangement: stack.drawn, host: stack.drawn.host });
  return {
    ...selection,
    from,
    ...prepareTabSelection(
      parent,
      child,
      { activeId: selection.activeId },
      drawing,
      true,
      children,
    ),
  };
}

/** Container config `show: 'dropped'`: a child arriving by move, or by
 *  registration after the stack's initial population, becomes the stack's
 *  active child. */
export function showArrival(
  c: StoreCore,
  parentId: NodeId,
  id: NodeId,
  how: 'moved' | 'registered' = 'moved',
  stacked = false,
  selection?: ReturnType<typeof captureArrivalSelection>,
): boolean {
  return selectArrival(c, parentId, id, how, stacked, selection);
}
