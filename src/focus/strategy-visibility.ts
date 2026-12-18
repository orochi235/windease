import { type CollapseDrag, collapseProjection, resolveCollapse } from '../collapse.js';
import { type DepartureReplacement, projectDeparture } from '../drop-departure.js';
import { machineIdentity } from '../fsm.js';
import { readCount } from '../layout/capacity.js';
import { desktopStrategy } from '../layout/desktop/strategy.js';
import { gridUsesViewportForColumns } from '../layout/grid/dims.js';
import { gridStrategy } from '../layout/grid/index.js';
import { mergeConfigRecord } from '../layout/inner-config.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import { layoutInput, layoutRow } from '../layout-node-adapter.js';
import type { LayoutStrategy, Size, StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { preservePinsAfterRemoval } from '../pinning.js';
import { strategyOptions } from '../same-config.js';
import { captureContainerStrategy } from '../store/container.js';
import { coreOf } from '../store/core.js';
import { effectiveStackActive, stackFallback } from '../store/fallback.js';
import type { Store } from '../store/index.js';
import { SPLIT_STRATEGY_ID, STACK_STRATEGY_ID } from '../store/options.js';
import { departStrategies } from '../store/participants.js';
import { renamedChild } from '../store/replace-slot.js';
import type { StoreView } from '../store/view.js';
import { trace } from '../trace.js';
import { arrangementOf, effectiveStack } from './arrangement.js';
import { MIN_NAVIGABLE_PX } from './minimum-extent.js';

interface AttachedHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
  natural: () => ReadonlyMap<string, Size>;
  drag: () => CollapseDrag | undefined;
  pointer: () => { x: number; y: number } | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
}

const attached = new WeakMap<Store, Map<NodeId, Set<AttachedHost>>>();

/** Use the same strategy registry as the host that owns this container. */
export function registerFocusStrategies(
  store: Store,
  parentId: NodeId,
  host: AttachedHost,
): () => void {
  let containers = attached.get(store);
  if (!containers) {
    containers = new Map();
    attached.set(store, containers);
  }
  let hosts = containers.get(parentId);
  if (!hosts) {
    hosts = new Set();
    containers.set(parentId, hosts);
  }
  hosts.add(host);
  return () => {
    hosts.delete(host);
    if (hosts.size === 0) containers.delete(parentId);
  };
}

export function focusHost(store: Store, parentId: NodeId): AttachedHost | undefined {
  const hosts = attached.get(store)?.get(parentId);
  return hosts && [...hosts].at(-1);
}

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;
interface HeadlessInputs {
  viewport: Size;
  state: unknown;
  storedState: unknown;
  natural: ReadonlyMap<string, Size> | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
  pointer: { x: number; y: number } | undefined;
}
interface HeadlessLayout {
  strategy: AnyStrategy;
  isCurrent: () => boolean;
  inputs?: HeadlessInputs;
}

const headless = new WeakMap<Store, WeakMap<object, HeadlessLayout>>();

export function noteHeadlessStrategy(
  store: Store,
  parent: Node,
  strategy: AnyStrategy,
  inputs?: HeadlessInputs,
): void {
  let containers = headless.get(store);
  if (!containers) {
    containers = new WeakMap();
    headless.set(store, containers);
  }
  const entries = containers;
  const lifecycle = machineIdentity(parent.lifecycle);
  const previous = entries.get(lifecycle);
  const current = previous?.isCurrent() ? previous : undefined;
  // A strategy-only note can seed a container before its first render. Once
  // drawn, keep the layout inputs even if that hint nominates another strategy.
  if (!inputs && current && (current.inputs || current.strategy === strategy)) return;
  coreOf(store).journal.note(entries, lifecycle, () => {
    if (previous) entries.set(lifecycle, previous);
    else entries.delete(lifecycle);
  });
  entries.set(lifecycle, {
    strategy,
    isCurrent: current?.isCurrent ?? captureContainerStrategy(store, parent.id),
    ...(inputs
      ? {
          inputs: {
            ...inputs,
            viewport: { ...inputs.viewport },
            natural: inputs.natural && new Map(inputs.natural),
            pointer: inputs.pointer && { ...inputs.pointer },
          },
        }
      : {}),
  });
}

function notedLayout(store: Store, node: Node) {
  const noted = headless.get(store)?.get(machineIdentity(node.lifecycle));
  return noted?.isCurrent() ? noted : undefined;
}

/** The outermost slot removed when this subtree and its empty ancestors leave. */
export function focusDepartureScope(view: StoreView, departing: NodeId): NodeId {
  let scope = departing;
  for (const id of projectDeparture(view, departing).removed) scope = id;
  return scope;
}

/** A drawn layout names its own strategy. A strategy-only note is a hint, so a lookup outranks it. */
function unhostedStrategy(
  id: string,
  noted: HeadlessLayout | undefined,
  lookup?: (id: string) => AnyStrategy | undefined,
): AnyStrategy | undefined {
  return (
    (noted?.inputs && noted.strategy) ??
    lookup?.(id) ??
    noted?.strategy ??
    fallbackStrategies.get(id)
  );
}

/** Inputs from whichever renderer owns this pane's parent layout. */
export function focusLayoutInputs(store: Store, parent: Node, supplied?: StrategyRegistry) {
  const host = focusHost(store, parent.id);
  const noted = host ? undefined : notedLayout(store, parent);
  const id = parent.container?.strategyId;
  const strategy =
    id === undefined
      ? undefined
      : host
        ? host.registry.get(id)
        : unhostedStrategy(id, noted, (id) => supplied?.get(id));
  return {
    host,
    noted: noted?.inputs,
    strategy,
    viewport: host ? host.viewport() : noted?.inputs?.viewport,
    natural: host ? host.natural() : noted?.inputs?.natural,
    includeChild: host ? host.includeChild : noted?.inputs?.includeChild,
    pointer: host ? host.pointer() : noted?.inputs?.pointer,
  };
}

export function hasCurrentFocusLayout(
  store: Store,
  parent: Node,
  supplied?: StrategyRegistry,
): boolean {
  const { host, strategy, viewport, includeChild } = focusLayoutInputs(store, parent, supplied);
  if (host || viewport || includeChild) return true;
  const container = parent.container;
  if (!container || !strategy?.shownChildren) return false;
  if (notedLayout(store, parent) || supplied?.has(container.strategyId)) return true;
  if (strategy.arranges === 'stack') return true;
  const options = strategyOptions(container.config);
  if (strategy === gridStrategy) return !gridUsesViewportForColumns(options);
  return (
    strategy.arranges === 'row' &&
    (typeof options.zoom === 'string' || readCount(options.maxItems) !== undefined)
  );
}

/** Resolve the registered strategy through the mounted or headless host. */
export function layoutStrategyFor(
  store: Store,
  node: Node,
  registry = focusHost(store, node.id)?.registry,
  unhostedLookup?: (id: string) => AnyStrategy | undefined,
): AnyStrategy | undefined {
  const id = node.container?.strategyId;
  if (id === undefined || node.hints?.render === 'flow') return undefined;
  if (registry) return registry.get(id);
  return unhostedStrategy(id, notedLayout(store, node), unhostedLookup);
}

/** The built-in an id names where no registry says otherwise. */
export function builtInStrategy(id: string): AnyStrategy | undefined {
  return fallbackStrategies.get(id);
}

const fallbackStrategies: StrategyRegistry = new Map([
  [STACK_STRATEGY_ID, stackStrategy as never],
  [SPLIT_STRATEGY_ID, stripStrategy as never],
  ['grid', gridStrategy as never],
  ['desktop', desktopStrategy() as never],
]);

export interface FocusDeparture {
  departing: NodeId;
  removeSlot: boolean;
}

export interface VisibilityProjection extends Partial<FocusDeparture> {
  /** Navigation follows the visible drag, while succession predicts the resting layout. */
  navigation?: { drag: CollapseDrag | null | undefined };
  strategies?: StrategyRegistry | undefined;
  order?: readonly NodeId[];
  replacement?: DepartureReplacement;
  placements?: ReadonlyMap<NodeId, Readonly<Record<string, unknown>>>;
}

export function projectedFocusPromotion(
  view: StoreView,
  departure?: Partial<FocusDeparture>,
): DepartureReplacement | undefined {
  if (!departure?.removeSlot || departure.departing === undefined) return undefined;
  const parentId = view.getNode(departure.departing)?.membership?.parentId;
  const replacement = projectDeparture(view, departure.departing).replacement;
  return replacement?.group.id === parentId ? replacement : undefined;
}

export function focusChildOrder(
  order: readonly NodeId[],
  replacement?: DepartureReplacement,
): readonly NodeId[] {
  if (!replacement || !order.includes(replacement.group.id)) return order;
  return order.map((id) => (id === replacement.group.id ? replacement.survivor.id : id));
}

export function focusOrderAfterRemoval(
  view: StoreView,
  order: readonly NodeId[],
  departing: NodeId,
  allowsPinning: boolean,
): readonly NodeId[] {
  const remaining = order.filter((id) => id !== departing);
  return allowsPinning
    ? preservePinsAfterRemoval(remaining, (id) => view.getPinnedIndex(id))
    : remaining;
}

/** Children the strategy can show in the current or projected arrangement. */
export function shownChildren(
  view: StoreView,
  parent: Node,
  projection: VisibilityProjection = {},
): ReadonlySet<NodeId> | undefined {
  const { store } = view;
  const container = parent.container;
  if (!container || parent.hints?.render === 'flow') return undefined;
  const { host, strategy, viewport, natural, includeChild, noted, pointer } = focusLayoutInputs(
    store,
    parent,
    projection.strategies,
  );
  if (host && !strategy) return new Set();
  if (!strategy) return undefined;
  try {
    if (!strategy.shownChildren && !viewport && !includeChild) return undefined;
    const { departing, order = container.childOrder } = projection;
    const read = (id: NodeId) => view.getNode(id);
    const navigation = projection.navigation;
    const drag = navigation && (navigation.drag === undefined ? host?.drag() : navigation.drag);
    const omitted =
      departing !== undefined && projection.removeSlot ? new Set([departing]) : undefined;
    const promotion = projection.replacement ?? projectedFocusPromotion(view, projection);
    const replacement = promotion?.group.membership?.parentId === parent.id ? promotion : undefined;
    const sourceNatural = replacement && focusLayoutInputs(store, replacement.group).natural;
    const remove =
      projection.removeSlot === true && departing !== undefined && order.includes(departing);
    const pinnedOrder = remove
      ? focusOrderAfterRemoval(view, order, departing, container.allowsPinning)
      : order;
    const projected = focusChildOrder(pinnedOrder, replacement);
    const projectedParent =
      projected === container.childOrder
        ? parent
        : { ...parent, container: { ...container, childOrder: [...projected] } };
    const projectedNodes = new Map<NodeId, Node>();
    for (const id of projected) {
      const child = replacement?.survivor.id === id ? replacement.survivor : read(id);
      if (!child) continue;
      const original = child.membership?.placement;
      const placement = projection.placements?.get(id) ?? original;
      projectedNodes.set(
        id,
        placement && placement !== original && child.membership
          ? { ...child, membership: { ...child.membership, placement } }
          : child,
      );
    }
    const collapse = collapseProjection(
      view,
      (id) => (id === parent.id ? projectedParent : (projectedNodes.get(id) ?? read(id))),
      omitted,
      replacement,
    );
    const ctx = { natural, drag: drag ?? undefined, includeChild, pointer };
    const row = layoutRow(
      view,
      parent.id,
      {
        ...ctx,
        natural: (id) =>
          (replacement?.survivor.id === id ? sourceNatural?.get(id) : undefined) ??
          natural?.get(id),
      },
      {
        children: projected.flatMap((id) => projectedNodes.get(id) ?? []),
        departing,
        collapse,
      },
    );
    const { items } = row;
    const openedByDrag = new Set<NodeId>();
    for (const { id, collapse: held } of drag ? items : []) {
      if (!held || held.extent < MIN_NAVIGABLE_PX) continue;
      const resting = collapse({ id: id as NodeId, parentId: parent.id });
      if (resting && held.extent > resting.extent) openedByDrag.add(id as NodeId);
    }
    let options = strategyOptions(container.config);
    let stack = effectiveStack(view, parent, options);
    let stored = container.state;
    if (replacement && strategy.renameChild) {
      const { items } = layoutRow(view, parent.id, ctx);
      const renamed = renamedChild(strategy, {
        from: replacement.group.id,
        to: replacement.survivor.id,
        childOrder: container.childOrder,
        items,
        state: stored === undefined ? strategy.initialState?.(items, options) : stored,
        options,
      });
      if (renamed.state !== undefined) stored = renamed.state;
      if (renamed.options) {
        options = mergeConfigRecord(options, renamed.options);
        stack = effectiveStack(view, parent, options);
      }
    } else if (replacement) {
      const { group, survivor } = replacement;
      const selection = arrangementOf(view, parent, options);
      if (selection) {
        const patch = {
          ...(selection.arranges === 'stack' && selection.options.activeId === group.id
            ? { activeId: survivor.id }
            : {}),
          ...(selection.options.zoom === group.id ? { zoom: survivor.id } : {}),
        };
        if (Object.keys(patch).length) {
          options = mergeConfigRecord(options, selection.patch(patch));
          stack = effectiveStack(view, parent, options);
        }
      }
    }
    if (departing !== undefined && stack && order.includes(departing)) {
      const child = read(departing);
      if (child?.lifecycle.state === 'visible' && stack.includes(child)) {
        const visible = new Set(stack.items(items).map(({ id }) => id as NodeId));
        const active = effectiveStackActive(
          stack.options,
          order,
          (id) => id === departing || visible.has(id),
          (id) => resolveCollapse(view, { id, parentId: parent.id }) === null,
        );
        const selection = stackFallback(
          stack.options,
          departing,
          order,
          visible,
          active,
          container.recentIds,
        );
        if (selection)
          options = mergeConfigRecord(options, stack.patch({ activeId: selection.activeId }));
      }
    }

    const notedState = noted && Object.is(stored, noted.storedState) ? noted : undefined;
    let state = notedState ? notedState.state : stored;
    const depart = (id: NodeId) => {
      if (state === undefined) return;
      for (const answering of departStrategies(store, parent.id)) {
        try {
          state = answering.depart?.(id, state);
          return;
        } catch (error) {
          trace('workspace', `${answering.name}.depart threw during focus projection: ${error}`);
        }
      }
    };
    if (
      projection.removeSlot &&
      departing !== undefined &&
      container.childOrder.includes(departing) &&
      read(departing)?.lifecycle.state !== 'destroyed'
    ) {
      depart(departing);
    }
    if (replacement) depart(replacement.group.id);
    if (!notedState && state === undefined) state = strategy.initialState?.(items, options);

    // With no viewport, a strip infers from its panes' extents whether the row has
    // been sized. A collapsed pane's extent is the policy's, so it is no evidence.
    const judged =
      !viewport && strategy.arranges === 'row'
        ? items.map((item) => (item.collapse ? { ...item, collapse: { extent: 0 } } : item))
        : items;
    const eligible = strategy.shownChildren?.({
      items: judged,
      state,
      options,
      ...(viewport ? { container: viewport } : {}),
      ...(pointer ? { pointer } : {}),
    });
    const shown = eligible && new Set(eligible as readonly NodeId[]);
    if (!viewport) {
      if (shown) for (const id of openedByDrag) shown.add(id);
      return shown ?? (includeChild ? new Set(items.map(({ id }) => id as NodeId)) : undefined);
    }
    const result = strategy.layout(
      layoutInput(row, { pointer }, { state, options, container: viewport }),
    );
    return new Set(
      [...result.placements]
        .filter(
          ([id, r]) =>
            (!shown || shown.has(id as NodeId) || openedByDrag.has(id as NodeId)) &&
            (!r.collapsed || openedByDrag.has(id as NodeId)) &&
            r.w >= MIN_NAVIGABLE_PX &&
            r.h >= MIN_NAVIGABLE_PX,
        )
        .map(([id]) => id as NodeId),
    );
  } catch (error) {
    trace('workspace', `${strategy.name} focus projection threw: ${error}`);
    return undefined;
  }
}
