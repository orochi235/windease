import type { CollapseDrag } from '../collapse.js';
import { type DepartureReplacement, departureNodes, projectDeparture } from '../drop-departure.js';
import { machineIdentity } from '../fsm.js';
import { readCount } from '../layout/capacity.js';
import { desktopStrategy } from '../layout/desktop/strategy.js';
import { gridUsesViewportForColumns } from '../layout/grid/dims.js';
import { gridStrategy } from '../layout/grid/index.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import type { LayoutStrategy, Size, StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { preservePinsAfterRemoval } from '../pinning.js';
import { strategyOptions } from '../same-config.js';
import { captureContainerStrategy } from '../store/container.js';
import { coreOf } from '../store/core.js';
import type { Store } from '../store/index.js';
import { SPLIT_STRATEGY_ID, STACK_STRATEGY_ID } from '../store/options.js';
import type { StoreView } from '../store/view.js';

interface AttachedHost {
  registry: StrategyRegistry;
  viewport: () => Size | null;
  natural: () => ReadonlyMap<string, Size>;
  drag: () => CollapseDrag | undefined;
  pointer: () => { x: number; y: number } | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
  /** Ask the collapse policy again, as a host attached below filters its children. */
  recollapse?: () => void;
  /** Replaced whenever `viewport`, `natural`, or `pointer` would answer differently. */
  inputs: () => object;
  watchInputs: (listener: () => void) => () => void;
}

const attached = new WeakMap<Store, Map<NodeId, Set<AttachedHost>>>();
const attachWatchers = new WeakMap<Store, Map<NodeId, Set<() => void>>>();

function hostsChanged(store: Store, parentId: NodeId): void {
  for (const watcher of [...(attachWatchers.get(store)?.get(parentId) ?? [])]) watcher();
}

/** Hear when the host `focusHost` names for this container changes, or its `inputs` do. */
export function watchFocusHost(store: Store, parentId: NodeId, listener: () => void): () => void {
  let host = focusHost(store, parentId);
  let release = host?.watchInputs(listener);
  const watcher = () => {
    const next = focusHost(store, parentId);
    if (next === host) return;
    release?.();
    host = next;
    release = next?.watchInputs(listener);
    listener();
  };
  let containers = attachWatchers.get(store);
  if (!containers) {
    containers = new Map();
    attachWatchers.set(store, containers);
  }
  const watchers = containers.get(parentId) ?? new Set();
  containers.set(parentId, watchers);
  watchers.add(watcher);
  return () => {
    release?.();
    watchers.delete(watcher);
    if (watchers.size === 0 && containers.get(parentId) === watchers) containers.delete(parentId);
  };
}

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
  // Its filter can empty the container. Detaching asks nothing: a parent that
  // stops drawing an empty container would draw it again for its lost filter.
  const above = store.truth.getParent(parentId)?.id;
  if (above !== undefined) for (const host of containers.get(above) ?? []) host.recollapse?.();
  hostsChanged(store, parentId);
  return () => {
    if (!hosts.delete(host)) return;
    if (hosts.size === 0 && containers.get(parentId) === hosts) containers.delete(parentId);
    hostsChanged(store, parentId);
  };
}

export function focusHost(store: Store, parentId: NodeId): AttachedHost | undefined {
  return focusHosts(store, parentId).at(-1);
}

/** Every host drawing this container, oldest first. Two views can show one container. */
export function focusHosts(store: Store, parentId: NodeId): readonly AttachedHost[] {
  return [...(attached.get(store)?.get(parentId) ?? [])];
}

/** Whether any host drawing `parent` hands `child` to its layout. */
export function reachesLayout(store: Store, parent: Node, child: Node): boolean {
  const hosts = attached.get(store)?.get(parent.id);
  if (!hosts?.size) return notedLayout(store, parent)?.inputs?.includeChild?.(child) !== false;
  for (const { includeChild } of hosts) if (includeChild?.(child) !== false) return true;
  return false;
}

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;
interface HeadlessInputs {
  viewport: Size;
  state: unknown;
  storedState: unknown;
  natural: ReadonlyMap<string, Size> | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
  pointer: { x: number; y: number } | undefined;
  drag: CollapseDrag | undefined;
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
            drag: inputs.drag && { ids: [...inputs.drag.ids], accepts: inputs.drag.accepts },
          },
        }
      : {}),
  });
}

function notedLayout(store: Store, node: Node) {
  const noted = headless.get(store)?.get(machineIdentity(node.lifecycle));
  return noted?.isCurrent() ? noted : undefined;
}

/** The last viewport measured for this strategy, even during host attachment. */
export function notedViewport(store: Store, parent: Node, strategy: AnyStrategy): Size | undefined {
  const noted = notedLayout(store, parent);
  return noted?.strategy === strategy ? noted.inputs?.viewport : undefined;
}

/** What the last headless layout of `parentId` was handed for its children's sizes. */
export function notedNaturalSizes(
  store: Store,
  parentId: NodeId,
): ReadonlyMap<string, Size> | undefined {
  const parent = store.truth.getNode(parentId);
  return parent && !focusHost(store, parentId)
    ? notedLayout(store, parent)?.inputs?.natural
    : undefined;
}

/** The outermost slot removed when this subtree and its empty ancestors leave. */
export function focusDepartureScope(view: StoreView, departing: NodeId): NodeId {
  let scope = departing;
  for (const id of departureNodes(view, departing).removed) scope = id;
  return scope;
}

/** A drawn layout names its own strategy. A strategy-only note is a hint, so a lookup outranks it. */
function unhostedStrategy(
  id: string,
  noted: HeadlessLayout | undefined,
  lookup?: (id: string) => AnyStrategy | undefined,
  includeBuiltIn = true,
): AnyStrategy | undefined {
  return (
    (noted?.inputs && noted.strategy) ??
    lookup?.(id) ??
    noted?.strategy ??
    (includeBuiltIn ? fallbackStrategies.get(id) : undefined)
  );
}

/** Inputs from whichever renderer owns this pane's parent layout. */
export function focusLayoutInputs(
  store: Store,
  parent: Node,
  supplied?: StrategyRegistry,
  host = focusHost(store, parent.id),
) {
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
    drag: host ? host.drag() : noted?.inputs?.drag,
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
  includeBuiltIn = true,
): AnyStrategy | undefined {
  const id = node.container?.strategyId;
  if (id === undefined || node.hints?.render === 'flow') return undefined;
  if (registry) return registry.get(id);
  return unhostedStrategy(id, notedLayout(store, node), unhostedLookup, includeBuiltIn);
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

/** Use caller-held layout state for as long as the stored state still agrees. */
export function drawnContainerState(
  stored: unknown,
  noted: ReturnType<typeof focusLayoutInputs>['noted'],
): unknown {
  return noted && Object.is(stored, noted.storedState) ? noted.state : stored;
}
