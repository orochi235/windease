import type { CollapseDrag } from '../collapse.js';
import { type DepartureReplacement, departureNodes, projectDeparture } from '../drop-departure.js';
import { machineIdentity } from '../fsm.js';
import { readCount } from '../layout/capacity.js';
import { desktopStrategy } from '../layout/desktop/strategy.js';
import { gridUsesViewportForColumns } from '../layout/grid/dims.js';
import { gridStrategy } from '../layout/grid/index.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import type { AnyLayoutStrategy, Size, StrategyRegistry, VisibleRect } from '../layout-types.js';
import type { LifecycleCap, Node, NodeId } from '../node.js';
import { preservePinsAfterRemoval } from '../pinning.js';
import { sameConfig, snapshotConfig, strategyOptions } from '../same-config.js';
import type { LayoutPoint } from '../space.js';
import { coreOf } from '../store/core.js';
import type { Store } from '../store/index.js';
import { captureContainerStrategy, installedStrategy } from '../store/installation.js';
import { SPLIT_STRATEGY_ID, STACK_STRATEGY_ID } from '../store/options.js';
import {
  capturingTrialInputs,
  readTrialInput,
  recordTrialInput,
  recordTrialInputOnce,
} from '../store/trial.js';
import type { StoreView } from '../store/view.js';
import { trace } from '../trace.js';

export interface AttachedHost {
  identity: object;
  registry: StrategyRegistry;
  viewport: () => Size | null;
  layoutViewport?: () => VisibleRect;
  natural: () => ReadonlyMap<string, Size>;
  drag: () => CollapseDrag | undefined;
  pointer: () => LayoutPoint | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
  /** A host of `id`, somewhere below, came, left others drawing it, or lays its children out with
   *  other inputs. What this one projects from there, a limit, a lock, or a collapse, may have moved. */
  nestedChanged?: (id: NodeId, removedBranch?: NodeId) => void;
  /** What drew a child container was rolled back. The store may still be mid-undo. */
  undone?: () => void;
  /** Replaced whenever `viewport`, `natural`, or `pointer` would answer differently. */
  inputs: () => object;
  watchInputs: (listener: () => void) => () => void;
}

interface HostGroup {
  hosts: Set<AttachedHost>;
  latest?: AttachedHost | undefined;
  measured?: AttachedHost | undefined;
}

const attached = new WeakMap<Store, Map<NodeId, HostGroup>>();
const attachWatchers = new WeakMap<Store, Map<NodeId, Set<() => void>>>();

const storeWatchers = new WeakMap<Store, Set<() => void>>();

/** Refresh the default choice when attachments or the presence of a viewport change. */
export function hostMeasurementChanged(store: Store, parentId: NodeId): boolean {
  const group = attached.get(store)?.get(parentId);
  const previous = group?.measured ?? group?.latest;
  if (group) {
    group.latest = undefined;
    group.measured = undefined;
    for (const host of group.hosts) {
      group.latest = host;
      if (host.viewport()) group.measured = host;
    }
  }
  const changed = previous !== (group?.measured ?? group?.latest);
  for (const watcher of [...(attachWatchers.get(store)?.get(parentId) ?? [])]) watcher();
  return changed;
}

/**
 * Hear about host attachments and layout input changes anywhere in `store`.
 * Readers such as `limitHints` descend through containers. Changes are
 * reported together on the next microtask.
 */
export function watchHosts(store: Store, listener: () => void): () => void {
  let live = true;
  let owed = false;
  const watcher = () => {
    if (owed) return;
    owed = true;
    queueMicrotask(() => {
      owed = false;
      if (live) listener();
    });
  };
  const watchers = storeWatchers.get(store) ?? new Set();
  storeWatchers.set(store, watchers);
  watchers.add(watcher);
  return () => {
    live = false;
    watchers.delete(watcher);
  };
}

export function navigationHost(
  store: Store,
  parentId: NodeId,
  sourceHost?: object,
  registry?: StrategyRegistry,
  flow?: boolean,
): AttachedHost | undefined {
  const fallback = () =>
    flow === undefined ? focusHost(store, parentId) : focusHostForRender(store, parentId, flow);
  if (!sourceHost && !registry) return fallback();
  let matchingRegistry: AttachedHost | undefined;
  let measuredMatch: AttachedHost | undefined;
  for (const host of attached.get(store)?.get(parentId)?.hosts ?? []) {
    if (host.identity === sourceHost) return host;
    if (host.registry === registry) {
      matchingRegistry = host;
      if (host.viewport()) measuredMatch = host;
    }
  }
  return measuredMatch ?? matchingRegistry ?? fallback();
}

/** Hear when the host `find` names for this container changes, or its `inputs` do. */
export function watchHost(
  store: Store,
  parentId: NodeId,
  find: () => AttachedHost | undefined,
  listener: () => void,
): () => void {
  let host = find();
  let release = host?.watchInputs(listener);
  let live = true;
  let pending = false;
  const watcher = () => {
    if (!live) return;
    const next = find();
    if (next === host) {
      if (host || pending) return;
      pending = true;
      queueMicrotask(() => {
        pending = false;
        if (live && !host) listener();
      });
      return;
    }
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
  const offHints = store.events.on('node.hintsChanged', ({ id }) => {
    if (id === parentId) watcher();
  });
  return () => {
    live = false;
    offHints();
    release?.();
    watchers.delete(watcher);
    if (watchers.size === 0 && containers.get(parentId) === watchers) containers.delete(parentId);
  };
}

const nestedRevisions = new WeakMap<LifecycleCap, number>();

/** The last change to inputs read through this container's descendants. */
export function nestedLayoutRevision(parent: Node): number {
  return nestedRevisions.get(parent.lifecycle) ?? 0;
}

/** Tell every host above `parentId` that a host of it came or went, or that its inputs changed. */
export function nestedHostChanged(
  store: Store,
  parentId: NodeId,
  change: 'updated' | 'last-detached' | 'undone' = 'updated',
): void {
  const containers = attached.get(store);
  let branch = parentId;
  let above = store.truth.getParent(branch);
  for (; above; branch = above.id, above = store.truth.getParent(branch)) {
    nestedRevisions.set(above.lifecycle, nestedLayoutRevision(above) + 1);
    for (const host of containers?.get(above.id)?.hosts ?? []) {
      try {
        if (change === 'undone') host.undone?.();
        else host.nestedChanged?.(parentId, change === 'last-detached' ? branch : undefined);
      } catch (error) {
        trace('layout', `nested layout observer for ${above.id} threw: ${error}`);
      }
    }
  }
  // These watchers only schedule a microtask and cannot change the set here.
  const watchers = storeWatchers.get(store);
  if (watchers) for (const watcher of watchers) watcher();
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
  let group = containers.get(parentId);
  if (!group) {
    group = { hosts: new Set() };
    containers.set(parentId, group);
  }
  const { hosts } = group;
  const core = coreOf(store);
  hosts.add(host);
  hostMeasurementChanged(store, parentId);
  if (!core.trial) core.publisher.layoutInputsChanged(parentId);
  nestedHostChanged(store, parentId);
  return () => {
    if (!hosts.delete(host)) return;
    const last = hosts.size === 0;
    if (last && containers.get(parentId) === group) containers.delete(parentId);
    hostMeasurementChanged(store, parentId);
    if (!core.trial) core.publisher.layoutInputsChanged(parentId);
    nestedHostChanged(store, parentId, last ? 'last-detached' : 'updated');
  };
}

export function focusHost(store: Store, parentId: NodeId): AttachedHost | undefined {
  const host = defaultHost(store, parentId);
  if (capturingTrialInputs(store))
    recordTrialInputOnce(
      store,
      `default-host:${parentId}`,
      () => () => defaultHost(store, parentId) === host,
    );
  return host;
}

/** Select a renderer for the record being read, which may still be published. */
export function focusHostForRender(
  store: Store,
  parentId: NodeId,
  flow: boolean,
): AttachedHost | undefined {
  const host = defaultHost(store, parentId, flow);
  if (capturingTrialInputs(store))
    recordTrialInputOnce(
      store,
      `default-host:${parentId}:${flow}`,
      () => () => defaultHost(store, parentId, flow) === host,
    );
  return host;
}

function defaultHost(store: Store, parentId: NodeId, flow?: boolean): AttachedHost | undefined {
  const group = attached.get(store)?.get(parentId);
  if (!group) return undefined;
  const { latest, measured } = group;
  if (!measured || measured === latest) return latest;
  return (flow ?? store.truth.getNode(parentId)?.hints?.render === 'flow') ? latest : measured;
}

export function hasMultipleFocusHosts(store: Store, parentId: NodeId): boolean {
  return (attached.get(store)?.get(parentId)?.hosts.size ?? 0) > 1;
}

/** Every host drawing this container, oldest first. Two views can show one container. */
export function focusHosts(store: Store, parentId: NodeId): readonly AttachedHost[] {
  const hosts = [...(attached.get(store)?.get(parentId)?.hosts ?? [])];
  if (capturingTrialInputs(store))
    recordTrialInputOnce(store, `host-set:${parentId}`, () => () => {
      const current = attached.get(store)?.get(parentId)?.hosts;
      return hosts.length === (current?.size ?? 0) && hosts.every((host) => current?.has(host));
    });
  return hosts;
}

/** The views read together by a nested resize-lock projection. */
export function resizeLockHosts(store: Store, id: NodeId): ReadonlySet<AttachedHost> | undefined {
  const hosts = attached.get(store)?.get(id)?.hosts;
  if (capturingTrialInputs(store)) {
    recordTrialInputOnce(store, `resize-lock-hosts:${id}`, () => {
      const inputs = [...(hosts ?? [])].map((host) => [host, host.inputs()] as const);
      return () => {
        const current = attached.get(store)?.get(id)?.hosts;
        return (
          (current?.size ?? 0) === inputs.length &&
          inputs.every(([host, input]) => current?.has(host) && host.inputs() === input)
        );
      };
    });
  }
  return hosts?.size ? hosts : undefined;
}

/** Whether any host drawing `parent` hands `child` to its layout. */
export function reachesLayout(store: Store, parent: Node, child: Node): boolean {
  const reached = passesFilters(store, parent, child);
  if (capturingTrialInputs(store))
    recordTrialInput(store, () => passesFilters(store, parent, child) === reached);
  return reached;
}

/** One admission predicate per drawing view, so a wrapper sees the items that actually reach it. */
export function layoutAdmissions(
  store: Store,
  parent: Node,
  matches?: (host: AttachedHost) => boolean,
): Array<(child: Node) => boolean> {
  const drawingHosts = () =>
    focusHosts(store, parent.id).filter(
      (host) =>
        (parent.hints?.render === 'flow' ||
          parent.container === undefined ||
          host.registry.has(parent.container.strategyId)) &&
        matches?.(host) !== false,
    );
  const drawing = drawingHosts();
  if (!attached.get(store)?.get(parent.id)?.hosts.size)
    return [(child) => reachesLayout(store, parent, child)];
  const recording = capturingTrialInputs(store);
  if (recording)
    recordTrialInput(store, () => {
      const current = drawingHosts();
      return (
        current.length === drawing.length && current.every((host, index) => host === drawing[index])
      );
    });
  return drawing.map(({ includeChild }) => layoutAdmission(store, includeChild, recording));
}

export function admitsTo(include: AttachedHost['includeChild'], child: Node): boolean {
  try {
    return include?.(child) !== false;
  } catch (error) {
    trace('workspace', 'includeChild threw, treating the child as admitted', {
      id: child.id,
      error,
    });
    return true;
  }
}

export function layoutAdmission(
  store: Store,
  includeChild: AttachedHost['includeChild'],
  recording = capturingTrialInputs(store),
): (child: Node) => boolean {
  return (child) => {
    const includes = admitsTo(includeChild, child);
    if (recording) recordTrialInput(store, () => admitsTo(includeChild, child) === includes);
    return includes;
  };
}

function passesFilters(store: Store, parent: Node, child: Node): boolean {
  const hosts = attached.get(store)?.get(parent.id)?.hosts;
  if (!hosts?.size) return admitsTo(notedLayout(store, parent)?.inputs?.includeChild, child);
  // A host without the strategy draws nothing, except where CSS lays the children out.
  const strategyId = parent.hints?.render === 'flow' ? undefined : parent.container?.strategyId;
  for (const { registry, includeChild } of hosts)
    if ((strategyId === undefined || registry.has(strategyId)) && admitsTo(includeChild, child))
      return true;
  return false;
}

type AnyStrategy = AnyLayoutStrategy;
export interface HeadlessInputs {
  viewport: Size;
  state: unknown;
  storedState: unknown;
  natural: ReadonlyMap<string, Size> | undefined;
  includeChild: ((node: Node) => boolean) | undefined;
  pointer: LayoutPoint | undefined;
  drag: CollapseDrag | undefined;
  registry?: StrategyRegistry | undefined;
}
type Measurements = Map<string, Size>;

// A child can have measurements in several layouts after moving between them.
// Keep only the latest map per renderer, without keeping retired layouts alive.
const measuredByChild = new WeakMap<object, Map<NodeId, WeakRef<Measurements>>>();

/** Forget measurements owned by a registration as part of removing it. */
export function forgetHeadlessMeasurements(store: Store, node: Node): void {
  const sources = measuredByChild.get(machineIdentity(node.lifecycle));
  if (!sources) return;
  const { journal } = coreOf(store);
  for (const [parentId, source] of sources) {
    const natural = source.deref();
    if (!natural) {
      sources.delete(parentId);
      continue;
    }
    const size = natural.get(node.id);
    if (!size) continue;
    journal.note(natural, node.id, () => natural.set(node.id, size));
    natural.delete(node.id);
  }
}

const dragCallbacks = new WeakMap<
  CollapseDrag,
  {
    original: CollapseDrag['accepts'];
    bound: CollapseDrag['accepts'];
  }
>();

function dragCallback(drag: CollapseDrag): CollapseDrag['accepts'] {
  const cached = dragCallbacks.get(drag);
  if (cached?.original === drag.accepts) return cached.bound;
  const bound = drag.accepts.bind(drag);
  dragCallbacks.set(drag, { original: drag.accepts, bound });
  return bound;
}

interface HeadlessSample {
  values: Record<string, unknown>;
  registry: StrategyRegistry | undefined;
  admitted: ReadonlyMap<NodeId, { lifecycle: object; included: boolean }> | undefined;
}

function sampleHeadlessInputs(
  view: StoreView,
  parent: NodeId,
  inputs: HeadlessInputs,
): HeadlessSample {
  const { includeChild, state, storedState, registry, ...measurements } = inputs;
  const admitted =
    includeChild &&
    new Map(
      view
        .getChildren(parent)
        .map((child) => [
          child.id,
          { lifecycle: machineIdentity(child.lifecycle), included: includeChild(child) },
        ]),
    );
  return {
    values: { ...measurements, ...snapshotConfig({ state, storedState }) },
    registry: registry && new Map(registry),
    admitted,
  };
}

function sameHeadlessSample(a: HeadlessSample | undefined, b: HeadlessSample | undefined): boolean {
  if (!a || !b) return a === b;
  return (
    sameEntries(a.registry, b.registry, Object.is) &&
    sameEntries(
      a.admitted,
      b.admitted,
      (x, y) => x.lifecycle === y.lifecycle && x.included === y.included,
    ) &&
    sameConfig(a.values, b.values)
  );
}

/** Snapshot mutable measurements and keep adapter methods on their original receiver. */
function rememberInputs(
  inputs: HeadlessInputs,
  measured: Measurements | undefined,
): HeadlessInputs {
  const { drag, pointer, viewport } = inputs;
  return {
    ...inputs,
    viewport: { ...viewport },
    natural: measured,
    pointer: pointer && { ...pointer },
    drag: drag && { ids: [...drag.ids], accepts: dragCallback(drag) },
  };
}

export interface HeadlessLayout {
  strategyId: string;
  installation: object | undefined;
  strategy: AnyStrategy;
  isCurrent: () => boolean;
  inputs?: HeadlessInputs;
  inputIdentity?: object;
  sample?: HeadlessSample;
}

const headless = new WeakMap<Store, WeakMap<object, HeadlessLayout>>();

/** Record what lays `parent` out. Returns how to put the record before it back. */
export function noteHeadlessStrategy(
  store: Store,
  parent: Node,
  strategy: AnyStrategy,
  inputs?: HeadlessInputs,
  notify: 'immediate' | 'after-draw' = 'immediate',
  view: StoreView = store.truth,
): { publish: () => void; restore: () => void } | undefined {
  if (!parent.container) return undefined;
  const { strategyId } = parent.container;
  const installation = installedStrategy(parent.container);
  let containers = headless.get(store);
  if (!containers) {
    containers = new WeakMap();
    headless.set(store, containers);
  }
  const entries = containers;
  const lifecycle = machineIdentity(parent.lifecycle);
  const previous = entries.get(lifecycle);
  const current =
    previous?.strategyId === strategyId &&
    previous.installation === installation &&
    previous.isCurrent()
      ? previous
      : undefined;
  // A strategy-only note can seed a container before its first render. Once
  // drawn, keep the layout inputs even if that hint nominates another strategy.
  if (!inputs && current && (current.inputs || current.strategy === strategy)) return undefined;
  let unbindMeasurements: (() => void) | undefined;
  const sources: Map<NodeId, WeakRef<Measurements>>[] = [];
  const measured = !coreOf(store).trial && inputs?.natural ? new Map<string, Size>() : undefined;
  if (measured && inputs?.natural) {
    for (const [key, size] of inputs.natural) {
      const id = key as NodeId;
      const drawn = view.getNode(id);
      const live = view === store.truth ? drawn : store.truth.getNode(id);
      if (!drawn || !live || machineIdentity(drawn.lifecycle) !== machineIdentity(live.lifecycle))
        continue;
      measured.set(key, { ...size });
      const identity = machineIdentity(live.lifecycle);
      let byParent = measuredByChild.get(identity);
      if (!byParent) {
        byParent = new Map();
        measuredByChild.set(identity, byParent);
      }
      sources.push(byParent);
    }
  }
  const restore = () => {
    unbindMeasurements?.();
    if (previous) entries.set(lifecycle, previous);
    else entries.delete(lifecycle);
  };
  const core = coreOf(store);
  const notifyHeadless = () => {
    const watchers = attachWatchers.get(store)?.get(parent.id);
    if (watchers) for (const watcher of watchers) watcher();
  };
  const publish = () => {
    if (core.trial || entries.get(lifecycle) !== noted) return;
    if (measured && !unbindMeasurements) {
      const ref = new WeakRef(measured);
      const releases = sources.map((byParent) => {
        const prior = byParent.get(parent.id);
        if (!prior) {
          for (const [id, source] of byParent) {
            if (!source.deref()) byParent.delete(id);
          }
        }
        const restore = () => {
          if (prior) byParent.set(parent.id, prior);
          else byParent.delete(parent.id);
        };
        core.journal.note(byParent, parent.id, restore);
        byParent.set(parent.id, ref);
        return () => {
          if (byParent.get(parent.id) === ref) restore();
        };
      });
      unbindMeasurements = () => {
        for (const release of releases) release();
        unbindMeasurements = undefined;
      };
    }
    nestedHostChanged(store, parent.id);
    if (!unchanged) {
      core.publisher.layoutInputsChanged(parent.id);
      notifyHeadless();
    }
  };
  core.journal.note(entries, lifecycle, () => {
    restore();
    if (!core.trial) {
      nestedHostChanged(store, parent.id, 'undone');
      notifyHeadless();
    }
  });
  const saved = inputs && (core.trial ? inputs : rememberInputs(inputs, measured));
  const sample = saved && !core.trial ? sampleHeadlessInputs(view, parent.id, saved) : undefined;
  const unchanged = current?.strategy === strategy && sameHeadlessSample(current.sample, sample);
  const noted: HeadlessLayout = {
    strategyId,
    installation,
    strategy,
    isCurrent: current?.isCurrent ?? captureContainerStrategy(store, parent.id),
    ...(sample ? { sample } : {}),
    ...(saved
      ? { inputs: saved, inputIdentity: (unchanged && current?.inputIdentity) || saved }
      : {}),
  };
  entries.set(lifecycle, noted);
  if (notify === 'immediate') publish();
  return {
    publish,
    restore: () => {
      if (entries.get(lifecycle) !== noted) return;
      restore();
      if (!core.trial) {
        nestedHostChanged(store, parent.id);
        notifyHeadless();
      }
    },
  };
}

/** A snapshot token for external readers of a headless layout. */
export function headlessLayoutSnapshot(store: Store, node: Node | undefined): object | undefined {
  return node && notedLayout(store, node)?.inputIdentity;
}

function notedLayout(store: Store, node: Node) {
  const noted = retiredLayout(store, node);
  return noted?.isCurrent() ? noted : undefined;
}

/** Whether the headless layout that last drew `parentId`, if one did, lays `child` out. */
export function headlessIncludes(store: Store, parentId: NodeId, child: Node): boolean {
  const parent = store.truth.getNode(parentId);
  return !parent || admitsTo(notedLayout(store, parent)?.inputs?.includeChild, child);
}

/** Track the source separately from the values a layout actually uses. */
function recordLayoutSource(
  store: Store,
  node: Node,
  host: AttachedHost | undefined,
  noted: HeadlessLayout | undefined,
): void {
  if (!capturingTrialInputs(store)) return;
  const { id } = node;
  if (host) {
    recordTrialInputOnce(
      store,
      host,
      () => () => attached.get(store)?.get(id)?.hosts.has(host) === true,
    );
    return;
  }
  recordTrialInputOnce(store, `headless-source:${id}`, () => () => {
    const now = currentHeadlessInputs(store, id);
    return (
      now === noted ||
      (now?.strategy === noted?.strategy &&
        Boolean(now?.inputs) === Boolean(noted?.inputs) &&
        (!now?.inputs?.includeChild || Boolean(noted?.inputs?.includeChild)))
    );
  });
}

function currentHeadlessInputs(store: Store, id: NodeId): HeadlessLayout | undefined {
  const live = store.truth.getNode(id);
  return live && notedLayout(store, live);
}

const hostFields = new WeakMap<AttachedHost, Map<string, object>>();

function layoutFieldKey(
  id: NodeId,
  field: string,
  host: AttachedHost | undefined,
): object | string {
  if (!host) return `headless:${id}:${field}`;
  let fields = hostFields.get(host);
  if (!fields) {
    fields = new Map();
    hostFields.set(host, fields);
  }
  let key = fields.get(field);
  if (!key) {
    key = {};
    fields.set(field, key);
  }
  return key;
}

function sameEntries<T>(
  now: ReadonlyMap<string, T> | undefined,
  seen: ReadonlyMap<string, T> | undefined,
  same: (a: T, b: T) => boolean,
): boolean {
  if (!now || !seen) return now === seen;
  if (now.size !== seen.size) return false;
  for (const [key, value] of seen) {
    const current = now.get(key);
    if (current === undefined || !same(current, value)) return false;
  }
  return true;
}

function recordedInputs(
  store: Store,
  { id }: Node,
  host: AttachedHost | undefined,
  inputs: HeadlessInputs | undefined,
  supplied: StrategyRegistry | undefined,
) {
  const now = () => currentHeadlessInputs(store, id)?.inputs;
  const read = <T>(
    field: string,
    value: T,
    current: () => T,
    same: (a: T, b: T) => boolean,
    snapshot?: (value: T) => T,
  ): T => {
    return readTrialInput(store, value, current, same, snapshot, layoutFieldKey(id, field, host));
  };
  return {
    get noted() {
      if (host) return undefined;
      return read(
        'state',
        inputs,
        now,
        (a, b) =>
          a === b ||
          Boolean(
            a && b && Object.is(a.storedState, b.storedState) && sameConfig(a.state, b.state),
          ),
        (noted) => noted && { ...noted, state: snapshotConfig({ state: noted.state }).state },
      );
    },
    get viewport() {
      return host
        ? read(
            'viewport',
            host.viewport(),
            host.viewport,
            sameConfig,
            (size) => size && { ...size },
          )
        : read('viewport', inputs?.viewport, () => now()?.viewport, sameConfig);
    },
    get natural() {
      return read<ReadonlyMap<string, Size> | undefined>(
        'natural',
        host ? host.natural() : inputs?.natural,
        host ? host.natural : () => now()?.natural,
        (a, b) => sameEntries(a, b, (x, y) => x.w === y.w && x.h === y.h),
        (sizes) => sizes && new Map([...sizes].map(([id, size]) => [id, { w: size.w, h: size.h }])),
      );
    },
    get pointer() {
      return read(
        'pointer',
        host ? host.pointer() : inputs?.pointer,
        host ? host.pointer : () => now()?.pointer,
        sameConfig,
        (point) => point && { ...point },
      );
    },
    get drag() {
      return read(
        'drag',
        host ? host.drag() : inputs?.drag,
        host ? host.drag : () => now()?.drag,
        (a, b) => a?.accepts === b?.accepts && sameConfig(a?.ids, b?.ids),
        (drag) => drag && { ids: [...drag.ids], accepts: drag.accepts },
      );
    },
    get registry() {
      // Capture the registry that was inherited from the draw, if any. The
      // caller's fallback is already part of the operation using this lookup.
      return (
        read(
          'registry',
          host ? host.registry : inputs?.registry,
          host ? () => host.registry : () => now()?.registry,
          (a, b) => sameEntries(a, b, Object.is),
          (registry) => registry && new Map(registry),
        ) ?? supplied
      );
    },
  };
}

/** The layout noted for this exact container record's strategy installation. */
export function retiredLayout(store: Store, node: Node): HeadlessLayout | undefined {
  const container = node.container;
  if (!container) return undefined;
  const noted = headless.get(store)?.get(machineIdentity(node.lifecycle));
  return noted?.strategyId === container.strategyId &&
    noted.installation === installedStrategy(container)
    ? noted
    : undefined;
}

/** The last viewport measured for this strategy, even during host attachment. */
export function notedViewport(store: Store, parent: Node, strategy: AnyStrategy): Size | undefined {
  const noted = notedLayout(store, parent);
  return noted?.strategy === strategy ? noted.inputs?.viewport : undefined;
}

/** What the last headless layout of `parentId` was handed for its children's sizes, until a
 *  host attached since has measured one of them itself. */
export function notedNaturalSizes(
  store: Store,
  parentId: NodeId,
): ReadonlyMap<string, Size> | undefined {
  const parent = store.truth.getNode(parentId);
  const natural = parent && notedLayout(store, parent)?.inputs?.natural;
  if (!natural) return undefined;
  for (const host of attached.get(store)?.get(parentId)?.hosts ?? [])
    if (host.natural().size > 0) return undefined;
  return natural;
}

/** A host measured the container, so what a headless layout was handed is out of date, even
 *  for a child the host stops measuring. */
export function dropNotedNaturalSizes(store: Store, parentId: NodeId): void {
  const parent = store.truth.getNode(parentId);
  const inputs = parent && notedLayout(store, parent)?.inputs;
  const natural = inputs?.natural;
  if (!inputs || !natural) return;
  coreOf(store).journal.note(inputs, 'natural', () => {
    inputs.natural = natural;
  });
  inputs.natural = undefined;
}

/** The outermost slot removed when this subtree and its empty ancestors leave. */
export function focusDepartureScope(view: StoreView, departing: NodeId): NodeId {
  let scope = departing;
  for (const id of departureNodes(view, departing).removed) scope = id;
  return scope;
}

type Supplied = StrategyRegistry | ((id: string) => AnyStrategy | undefined);

/** How a caller may steer {@link containerStrategy}. Every field narrows or adds a
 *  source; none reorders them. */
export interface StrategyLookup {
  /** The registry of the host drawing the container, in place of the default drawing host. */
  drawnBy?: StrategyRegistry | undefined;
  /** The caller's own registry (a provider's, a headless caller's). It outranks a
   *  strategy-only note, never a host or a drawn layout. */
  supplied?: Supplied | undefined;
  /** Whether the built-in ids (`stack`, `split`, `grid`, `desktop`) answer last. Default true. */
  includeBuiltIn?: boolean;
}

function suppliedGet(supplied: Supplied | undefined, id: string): AnyStrategy | undefined {
  return typeof supplied === 'function' ? supplied(id) : supplied?.get(id);
}

function registryStrategy(store: Store, registry: StrategyRegistry, id: string) {
  const strategy = registry.get(id);
  return capturingTrialInputs(store)
    ? readTrialInput(store, strategy, () => registry.get(id), Object.is)
    : strategy;
}

/** Past the host and the noted layout: the caller's registry, a note's hint, the
 *  store's own registry, the built-ins. */
function registeredStrategy(
  store: Store,
  id: string,
  hint: AnyStrategy | undefined,
  { supplied, includeBuiltIn = true }: StrategyLookup,
): AnyStrategy | undefined {
  return (
    suppliedGet(supplied, id) ??
    hint ??
    (store.strategies && registryStrategy(store, store.strategies, id)) ??
    (includeBuiltIn ? fallbackStrategy(id) : undefined)
  );
}

/**
 * The strategy that lays `node` out: the one lookup every caller uses, so a
 * preview, an accept check, a commit, focus, and a headless wrap name the same
 * strategy for one container. In order:
 *
 * 1. a flow-rendered container has none;
 * 2. a mounted host's registry (`drawnBy`, else the newest measured host, or the newest
 *    attachment for flow and before measurement) is
 *    the whole answer, even when it lacks the id;
 * 3. a headless layout that drew the container names its own strategy;
 * 4. the caller's `supplied` registry;
 * 5. a strategy-only note (a drop, a float) of this container;
 * 6. the store's own registry (`new Store({ strategies })`);
 * 7. the built-ins.
 *
 * Notes are keyed by the container's lifecycle, so a snapshot restore clears
 * 3 and 5; 6 is what survives it. Headless: nothing here reads the DOM.
 */
export function containerStrategy(
  store: Store,
  node: Node,
  lookup: StrategyLookup = {},
): AnyStrategy | undefined {
  const id = node.container?.strategyId;
  if (id === undefined || node.hints?.render === 'flow') return undefined;
  const host = lookup.drawnBy ? undefined : focusHostForRender(store, node.id, false);
  const registry = lookup.drawnBy ?? host?.registry;
  const noted = registry ? undefined : notedLayout(store, node);
  if (!lookup.drawnBy) recordLayoutSource(store, node, host, noted);
  if (registry) return registryStrategy(store, registry, id);
  return (
    (noted?.inputs && noted.strategy) ?? registeredStrategy(store, id, noted?.strategy, lookup)
  );
}

/**
 * What `strategyId` names for a container not yet in the store — a wrapper about
 * to be created inside `within` — by the same sources as {@link containerStrategy}:
 * `within`'s mounted host, else the caller's registry, the store's, the built-ins.
 */
export function strategyNamed(
  store: Store,
  strategyId: string,
  within: NodeId | undefined,
  lookup: StrategyLookup = {},
): AnyStrategy | undefined {
  const registry =
    lookup.drawnBy ?? (within === undefined ? undefined : focusHost(store, within)?.registry);
  if (registry) return registryStrategy(store, registry, strategyId);
  return registeredStrategy(store, strategyId, undefined, lookup);
}

/** Inputs from whichever renderer owns this pane's parent layout. `retired` stands in for the
 *  noted layout of a container described as it was. */
export function focusLayoutInputs(
  store: Store,
  parent: Node,
  supplied?: StrategyRegistry,
  host?: AttachedHost,
  retired?: HeadlessLayout | null,
  trackSource = true,
  drawnBy?: StrategyRegistry,
  inheritedRegistry = false,
) {
  const past = retired !== undefined;
  if (past) host = undefined;
  else {
    const flow = parent.hints?.render === 'flow';
    host ??= trackSource
      ? focusHostForRender(store, parent.id, flow)
      : defaultHost(store, parent.id, flow);
  }
  const noted = past ? (retired ?? undefined) : host ? undefined : notedLayout(store, parent);
  // An inherited registry answers only for a container without its own rendering.
  if (inheritedRegistry && noted?.inputs) {
    drawnBy = undefined;
    supplied = undefined;
  }
  if (!past && trackSource) recordLayoutSource(store, parent, host, noted);
  const strategy = past
    ? parent.hints?.render === 'flow' || !parent.container
      ? undefined
      : (noted?.strategy ??
        registeredStrategy(store, parent.container.strategyId, undefined, {
          supplied: drawnBy ?? supplied,
        }))
    : containerStrategy(store, parent, { drawnBy: host?.registry ?? drawnBy, supplied });
  const drawn = noted?.inputs !== undefined;
  const includeChild = host ? host.includeChild : noted?.inputs?.includeChild;
  if ((host || drawn) && !past && trackSource && capturingTrialInputs(store)) {
    return Object.assign(recordedInputs(store, parent, host, noted?.inputs, supplied), {
      host,
      drawn,
      strategy,
      includeChild,
    });
  }
  return {
    host,
    noted: noted?.inputs,
    drawn,
    strategy,
    viewport: host ? host.viewport() : noted?.inputs?.viewport,
    natural: host ? host.natural() : noted?.inputs?.natural,
    includeChild,
    pointer: host ? host.pointer() : noted?.inputs?.pointer,
    drag: host ? host.drag() : noted?.inputs?.drag,
    registry: host ? host.registry : (noted?.inputs?.registry ?? supplied),
  };
}

/** The registry of the parent rendering, without reading unrelated layout inputs. */
export function focusLayoutRegistry(store: Store, parent: Node): StrategyRegistry | undefined {
  const host = focusHostForRender(store, parent.id, parent.hints?.render === 'flow');
  const noted = host ? undefined : notedLayout(store, parent);
  recordLayoutSource(store, parent, host, noted);
  return capturingTrialInputs(store)
    ? recordedInputs(store, parent, host, noted?.inputs, undefined).registry
    : (host?.registry ?? noted?.inputs?.registry);
}

/** The drag `parent` is laid out for: the caller's, or its renderer's where the caller has no
 *  say. Null is a say, that there is none. */
export function layoutDrag(
  store: Store,
  parent: Node | undefined,
  drag: CollapseDrag | null | undefined,
): CollapseDrag | undefined {
  if (drag !== undefined) return drag ?? undefined;
  return parent && focusLayoutInputs(store, parent).drag;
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
  if (store.strategies?.has(container.strategyId)) return true;
  return (
    strategy.arranges === 'row' &&
    (typeof options.zoom === 'string' || readCount(options.maxItems) !== undefined)
  );
}

let fallbackStrategies: StrategyRegistry | undefined;

/** Built on first use: an import cycle can load this module before the strategies it names. */
function fallbackStrategy(id: string) {
  fallbackStrategies ??= new Map([
    [STACK_STRATEGY_ID, stackStrategy as never],
    [SPLIT_STRATEGY_ID, stripStrategy as never],
    ['grid', gridStrategy as never],
    ['desktop', desktopStrategy() as never],
  ]);
  return fallbackStrategies.get(id);
}

export interface FocusDeparture {
  departing: NodeId;
  removeSlot: boolean;
}

export interface VisibilityProjection extends Partial<FocusDeparture> {
  /** Navigation follows the visible drag, while succession predicts the resting layout. */
  navigation?: { drag: CollapseDrag | null | undefined };
  strategies?: StrategyRegistry | undefined;
  drawnBy?: StrategyRegistry | undefined;
  order?: readonly NodeId[];
  replacement?: DepartureReplacement;
  placements?: ReadonlyMap<NodeId, Readonly<Record<string, unknown>>>;
  records?: ReadonlyMap<NodeId, Node | undefined> | undefined;
  /** Renderers of the outgoing installation, including an empty list when none drew it. */
  retired?: readonly ReturnType<typeof focusLayoutInputs>[] | undefined;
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
  noted: { state: unknown; storedState: unknown } | undefined,
): unknown {
  return noted && Object.is(stored, noted.storedState) ? noted.state : stored;
}
