import { type CollapseDrag, collapseProjection, resolveLiveCollapse } from '../collapse.js';
import { type DepartureReplacement, projectDeparture } from '../drop-departure.js';
import { machineIdentity } from '../fsm.js';
import { readCount } from '../layout/capacity.js';
import { gridStrategy } from '../layout/grid/index.js';
import {
  innerConfig,
  innerConfigPatch,
  mergeConfigRecord,
  wrappedStrategy,
} from '../layout/inner-config.js';
import { assignedPageItems, pageInnerStrategy } from '../layout/page.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type {
  HiddenItem,
  LayoutItem,
  LayoutStrategy,
  Size,
  StrategyRegistry,
} from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { preservePinsAfterRemoval } from '../pinning.js';
import { isRecord, strategyOptions } from '../same-config.js';
import { captureContainerStrategy } from '../store/container.js';
import { coreOf } from '../store/core.js';
import { effectiveStackActive, stackFallback } from '../store/fallback.js';
import type { Store } from '../store/index.js';
import { SPLIT_STRATEGY_ID, STACK_STRATEGY_ID } from '../store/options.js';
import { trace } from '../trace.js';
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

function knownStrategy(
  store: Store,
  node: Node,
  registry?: StrategyRegistry,
): AnyStrategy | undefined {
  if (!node.container) return undefined;
  if (registry) return registry.get(node.container.strategyId);
  return notedLayout(store, node)?.strategy;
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
        : (noted?.strategy ?? supplied?.get(id) ?? fallbackStrategies.get(id));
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
  if (container.strategyId === STACK_STRATEGY_ID) return true;
  const options = strategyOptions(container.config);
  return (
    container.strategyId === SPLIT_STRATEGY_ID &&
    (typeof options.zoom === 'string' || readCount(options.maxItems) !== undefined)
  );
}

/** Resolve the registered strategy through the mounted or headless host. */
export function layoutStrategyFor(
  store: Store,
  node: Node,
  registry = focusHost(store, node.id)?.registry,
): AnyStrategy | undefined {
  return (
    knownStrategy(store, node, registry) ??
    (node.container && fallbackStrategies.get(node.container.strategyId))
  );
}

export function effectiveStack(
  store: Store,
  node: Node,
  ...options: [config?: unknown, previewStrategy?: object]
) {
  const selection = wrappedSelectionConfig(store, node, ...options);
  return selection?.stack ? selection : undefined;
}

/** A composite stack owns only the children forwarded to its tiled strategy. */
export function stackIncludes(store: Store, parent: Node, child: Node): boolean {
  return effectiveStack(store, parent)?.includes(child) === true;
}

/** Settings of the stack or strip that owns a replaceable layout slot. */
export function wrappedSelectionConfig(
  store: Store,
  node: Node,
  ...configAndStrategy: [config?: unknown, previewStrategy?: object]
) {
  const [config, previewStrategy] = configAndStrategy;
  const container = node.container;
  if (!container) return undefined;
  const { includeChild } = focusLayoutInputs(store, node);
  let strategy: object | undefined = previewStrategy ?? layoutStrategyFor(store, node);
  const outer = strategyOptions(configAndStrategy.length ? config : container.config);
  let options = outer;
  const tabFilters: ((items: LayoutItem[]) => LayoutItem[])[] = [];
  const outerOptions: { options: Record<string, unknown>; flat: boolean }[] = [];
  const filters: ((items: LayoutItem[]) => LayoutItem[])[] = [];
  let paged = false;
  let pageScoped = false;
  while (strategy) {
    const pager = pageInnerStrategy(strategy);
    if (pager) {
      paged = true;
      const config = options;
      if (config.mode !== 'flowed') {
        pageScoped = true;
        filters.push((items) => assignedPageItems(items, config, container.state));
      }
      outerOptions.push({ options, flat: false });
      options = innerConfig(options, false);
      strategy = pager;
      continue;
    }
    const wrapper = wrappedStrategy(strategy);
    if (!wrapper) break;
    if (wrapper.items) {
      const filter = wrapper.items;
      const current = options;
      const select = (items: LayoutItem[]) => filter(items, current);
      tabFilters.push(select);
      filters.push(select);
    }
    if (wrapper.options !== 'shared') {
      const inner = innerConfig(options, true);
      if (inner !== options) outerOptions.push({ options, flat: true });
      options = inner;
    }
    strategy = wrapper.inner;
  }
  if (
    !strategy ||
    !('name' in strategy) ||
    (strategy.name !== stackStrategy.name && strategy.name !== stripStrategy.name)
  )
    return undefined;
  const items = (candidates: LayoutItem[]) =>
    filters.reduce((result, filter) => filter(result), candidates);
  return {
    options,
    outer,
    items,
    stack: strategy.name === stackStrategy.name,
    paged,
    writesActiveId(patch: unknown): boolean {
      let bag = patch;
      for (const _outer of outerOptions) bag = isRecord(bag) ? bag.inner : undefined;
      return isRecord(bag) && Object.hasOwn(bag, 'activeId');
    },
    /** Eligibility to select a tab also applies to tabs on other pages. */
    includesTab(child: Node): boolean {
      if (host?.includeChild?.(child) === false) return false;
      return (
        tabFilters.reduce((result, filter) => filter(result), [nodeToLayoutItem(child)]).length > 0
      );
    },
    patch(delta: Record<string, unknown>): Record<string, unknown> {
      return outerOptions.reduceRight(
        (patch, outer) =>
          innerConfigPatch(patch, outer.options, outer.flat) as Record<string, unknown>,
        delta,
      );
    },
    members(children: readonly Node[]): Set<string> {
      const candidates = children
        .filter((child) => includeChild?.(child) !== false)
        .map((child) => nodeToLayoutItem(child));
      return new Set(items(candidates).map(({ id }) => id));
    },
    includes(child: Node): boolean {
      if (includeChild?.(child) === false) return false;
      if (!pageScoped) return items([nodeToLayoutItem(child)]).length > 0;
      const siblings = container.childOrder.flatMap((id) => {
        const sibling = id === child.id ? child : store.getNodeTruth(id);
        return sibling?.lifecycle.state === 'visible' && includeChild?.(sibling) !== false
          ? [nodeToLayoutItem(sibling)]
          : [];
      });
      if (!siblings.some(({ id }) => id === child.id)) siblings.push(nodeToLayoutItem(child));
      return items(siblings).some(({ id }) => id === child.id);
    },
  };
}

const fallbackStrategies: StrategyRegistry = new Map([
  [STACK_STRATEGY_ID, stackStrategy as never],
  [SPLIT_STRATEGY_ID, stripStrategy as never],
  ['grid', gridStrategy as never],
]);

export interface FocusDeparture {
  departing: NodeId;
  removeSlot: boolean;
}

export interface VisibilityProjection extends Partial<FocusDeparture> {
  published?: boolean;
  /** Navigation follows the visible drag, while succession predicts the resting layout. */
  navigation?: { drag: CollapseDrag | null | undefined };
  strategies?: StrategyRegistry | undefined;
  order?: readonly NodeId[];
  replacement?: DepartureReplacement;
  placements?: ReadonlyMap<NodeId, Readonly<Record<string, unknown>>>;
}

export function projectedFocusPromotion(
  store: Store,
  departure?: Partial<FocusDeparture>,
): DepartureReplacement | undefined {
  if (!departure?.removeSlot || departure.departing === undefined) return undefined;
  const parentId = store.getNodeTruth(departure.departing)?.membership?.parentId;
  const replacement = projectDeparture(store, departure.departing).replacement;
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
  store: Store,
  order: readonly NodeId[],
  departing: NodeId,
  allowsPinning: boolean,
): readonly NodeId[] {
  const remaining = order.filter((id) => id !== departing);
  return allowsPinning
    ? preservePinsAfterRemoval(remaining, (id) => store.getPinnedIndex(id))
    : remaining;
}

/** Children the strategy can show in the current or projected arrangement. */
export function shownChildren(
  store: Store,
  parent: Node,
  projection: VisibilityProjection = {},
): ReadonlySet<NodeId> | undefined {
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
    const { departing, order = container.childOrder, published } = projection;
    const read = published
      ? (id: NodeId) => store.getNode(id)
      : (id: NodeId) => store.getNodeTruth(id);
    const navigation = projection.navigation;
    const drag = navigation && (navigation.drag === undefined ? host?.drag() : navigation.drag);
    const omitted =
      departing !== undefined && projection.removeSlot ? new Set([departing]) : undefined;
    const promotion = projection.replacement ?? projectedFocusPromotion(store, projection);
    const replacement = promotion?.group.membership?.parentId === parent.id ? promotion : undefined;
    const sourceNatural = replacement && focusLayoutInputs(store, replacement.group).natural;
    const remove =
      projection.removeSlot === true && departing !== undefined && order.includes(departing);
    const pinnedOrder = remove
      ? focusOrderAfterRemoval(store, order, departing, container.allowsPinning)
      : order;
    const projected = focusChildOrder(pinnedOrder, replacement);
    const projectedParent =
      projected === container.childOrder
        ? parent
        : { ...parent, container: { ...container, childOrder: [...projected] } };
    const projectedNodes = new Map<NodeId, Node>();
    for (const [index, id] of projected.entries()) {
      const child = replacement?.survivor.id === id ? replacement.survivor : read(id);
      if (!child) continue;
      const original = child.membership?.placement;
      let placement = projection.placements?.get(id) ?? original;
      if (remove && container.allowsPinning && typeof placement?.pinned === 'number') {
        placement = { ...placement, pinned: index };
      }
      projectedNodes.set(
        id,
        placement && placement !== original && child.membership
          ? { ...child, membership: { ...child.membership, placement } }
          : child,
      );
    }
    const collapse = collapseProjection(
      store,
      (id) => (id === parent.id ? projectedParent : (projectedNodes.get(id) ?? read(id))),
      omitted,
      replacement,
    );
    const hidden: HiddenItem[] = [];
    const openedByDrag = new Set<NodeId>();
    let visibleCount = 0;
    const items = projected.flatMap((id) => {
      const promoted = replacement?.survivor.id === id;
      const child = projectedNodes.get(id);
      if (!child || includeChild?.(child) === false) return [];
      const placement = child.membership?.placement;
      if (
        child.lifecycle.state === 'hidden' ||
        (id === departing && child.lifecycle.state === 'visible')
      ) {
        hidden.push({ id, before: visibleCount, ...(placement ? { placement } : {}) });
      }
      if (child.lifecycle.state !== 'visible' || id === departing) return [];
      visibleCount++;
      const item = nodeToLayoutItem(child);
      const measured = (promoted ? sourceNatural?.get(id) : undefined) ?? natural?.get(id);
      if (measured && item.hints?.sizing) item.natural = measured;
      const held = collapse({ store, id, parentId: parent.id, ...(drag ? { drag } : {}) });
      if (held) {
        item.collapse = held;
        if (drag && held.extent >= MIN_NAVIGABLE_PX) {
          const resting = collapse({ store, id, parentId: parent.id });
          if (resting && held.extent > resting.extent) openedByDrag.add(id);
        }
      }
      return [item];
    });
    let options = strategyOptions(container.config);
    let stack = effectiveStack(store, parent, options);
    if (replacement) {
      const { group, survivor } = replacement;
      const selection = wrappedSelectionConfig(store, parent, options);
      if (selection) {
        const patch = {
          ...(selection.stack && selection.options.activeId === group.id
            ? { activeId: survivor.id }
            : {}),
          ...(selection.options.zoom === group.id ? { zoom: survivor.id } : {}),
        };
        if (Object.keys(patch).length) {
          options = mergeConfigRecord(options, selection.patch(patch));
          stack = effectiveStack(store, parent, options);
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
          (id) => resolveLiveCollapse({ store, id, parentId: parent.id }) === null,
        );
        const selection = stackFallback(stack.options, departing, order, visible, active);
        if (selection)
          options = mergeConfigRecord(options, stack.patch({ activeId: selection.activeId }));
      }
    }

    const stored = published ? container.state : store.getContainerState(parent.id);
    let state =
      noted?.state !== undefined && Object.is(stored, noted.storedState) ? noted.state : stored;
    const depart = (id: NodeId) => {
      if (state === undefined || !host || !strategy.depart) return;
      try {
        state = strategy.depart(id, state);
      } catch (error) {
        trace('workspace', `${strategy.name}.depart threw during focus projection: ${error}`);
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
    if (state === undefined) state = strategy.initialState?.(items, options);

    const eligible = strategy.shownChildren?.({
      items,
      state,
      options,
      ...(viewport ? { container: viewport } : {}),
      ...(pointer ? { pointer } : {}),
    });
    const shown = eligible && new Set(eligible as readonly NodeId[]);
    if (!viewport)
      return shown ?? (includeChild ? new Set(items.map(({ id }) => id as NodeId)) : undefined);
    const result = strategy.layout({
      items,
      state,
      options,
      container: viewport,
      ...(hidden.length ? { hidden } : {}),
      ...(pointer ? { pointer } : {}),
    });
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
