/**
 * How a preset reaches a store, and what it looks like once there: the loader,
 * the trial load that says whether the pane to focus first is on screen, and
 * the child order and stack tab a listing reports without a store.
 */
import { createNode } from '../constructors.js';
import { DuplicateNodeError, InvariantViolationError, PinIndexError } from '../errors.js';
import { containerStrategy, noteHeadlessStrategy } from '../focus/strategy-visibility.js';
import { layoutInput, layoutRow, UNHOSTED } from '../layout-node-adapter.js';
import type { Size, StrategyRegistry } from '../layout-types.js';
import { asNodeId, type Node, type NodeId } from '../node.js';
import { placeRespectingPins } from '../pinning.js';
import { reconcileContainerState, reconcilePinned } from '../reconcile.js';
import { strategyOptions } from '../same-config.js';
import { chosenChild, ENTERABLE, firstRefused } from '../showing.js';
import { effectiveStackActive, stackFallback } from '../store/fallback.js';
import type { Store } from '../store/index.js';
import { strategyInstallation } from '../store/installation.js';
import { runTrial } from '../store/trial.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';
import type { Preset, PresetNode } from './preset.js';

/** One node of a merged preset tree, and the container holding it. */
export interface PresetEntry {
  node: PresetNode;
  parentId?: string;
}

/** Construct the same capabilities for loading and property reporting. */
export function createPresetNode(
  node: PresetNode,
  parentId: string | undefined,
  placement?: Record<string, unknown>,
  state?: unknown,
) {
  return createNode({
    id: asNodeId(node.id),
    kind: node.kind ?? (node.strategy ? 'group' : 'panel'),
    ...(parentId === undefined
      ? { parentId: undefined, placement: undefined }
      : { parentId: asNodeId(parentId), placement }),
    container: node.strategy
      ? {
          strategyId: node.strategy,
          state,
          config: node.config ?? {},
          allowsPinning: node.allowsPinning,
          autoUnsplit: node.autoUnsplit,
          autoPrune: node.autoPrune,
        }
      : undefined,
    focus: !node.strategy,
    meta: node.meta,
    hints: node.hints,
    lock: node.lock,
  });
}

/** Reject numeric pins `node`'s children cannot all hold. */
export function assertPresetPins(presetId: string, node: PresetNode): void {
  const children = node.children ?? [];
  if (node.allowsPinning === false) return;
  const slots = new Map<number, NodeId>();
  for (const child of children) {
    const at = child.placement?.pinned;
    if (typeof at !== 'number') continue;
    const id = asNodeId(child.id);
    if (!Number.isInteger(at) || at < 0 || at >= children.length) {
      throw new PinIndexError(id, at, children.length);
    }
    const previous = slots.get(at);
    if (previous !== undefined) {
      throw new InvariantViolationError(
        'pin-slot-conflict',
        `preset ${presetId}: ${previous} and ${id} both pin slot ${at} in ${node.id}`,
        { id, previous, parentId: asNodeId(node.id), at },
      );
    }
    slots.set(at, id);
  }
}

/**
 * How a preset reaches its store. `'forced'` is `presetToStore`, which pins
 * children and sets state past their container's arrange lock. `'declared'` is
 * JSX, where the starting state is installed at construction and the lock
 * holds off pins and later state writes.
 */
export type PresetLoad = 'forced' | 'declared';

/** Whether `pinned`, as a preset writes it, asks for a pin. @internal */
export function isPresetPin(pinned: unknown): boolean {
  return pinned === true || typeof pinned === 'number';
}

/** Whether loading pins `node`'s children. @internal */
export function presetAppliesPins(node: PresetNode, load: PresetLoad): boolean {
  if (node.allowsPinning === false) return false;
  const { lock } = node;
  return load === 'forced' || !(typeof lock === 'object' ? lock.arrange === true : lock);
}

/** Child order after explicit pins reserve their slots. @internal */
export function presetPinnedOrder(node: PresetNode, load: PresetLoad): NodeId[] {
  const children = node.children ?? [];
  let order = children.map(({ id }) => asNodeId(id));
  const pins = new Map<NodeId, number>();
  if (presetAppliesPins(node, load)) {
    for (const child of children) {
      const pin = child.placement?.pinned;
      if (typeof pin !== 'number') continue;
      const id = asNodeId(child.id);
      if (order[pin] !== id)
        order = placeRespectingPins(order, id, pin, (id) => pins.get(id) ?? null);
      pins.set(id, order.indexOf(id));
    }
  }
  return order;
}

/** Whether `node` lays its children out in document flow, so its strategy withholds none of them. */
function isFlow(node: PresetNode): boolean {
  return node.hints?.render === 'flow';
}

/**
 * The config a stack has once its hidden tabs are hidden, and the tab or zoomed
 * pane it then displays, for a listing with no store to ask. A collapse policy
 * is not consulted. Under flow rendering every tab is on screen, so there is no
 * `active` or `shown`. @internal
 */
export function initialPresetStack(
  node: PresetNode,
  load: PresetLoad,
): {
  config: Record<string, unknown>;
  active?: NodeId | undefined;
  shown?: NodeId | undefined;
} {
  const order = presetPinnedOrder(node, load);
  const visible = new Set(order);
  const isVisible = (id: NodeId) => visible.has(id);
  const zoomIsOpen = () => true;
  const flow = isFlow(node);
  let config = node.config ?? {};
  for (const child of node.children ?? []) {
    if (!child.hidden) continue;
    const id = asNodeId(child.id);
    const before = flow ? undefined : effectiveStackActive(config, order, isVisible, zoomIsOpen);
    visible.delete(id);
    if (!flow && id !== before) continue;
    const fallback = stackFallback(config, id, order, visible, before);
    if (fallback) config = { ...config, activeId: fallback.activeId };
  }
  if (flow) return { config };
  return {
    config,
    active: effectiveStackActive(config, order, isVisible),
    shown: effectiveStackActive(config, order, isVisible, zoomIsOpen),
  };
}

/**
 * Register a preset's nodes into `store`, then set their state, pin, show and
 * hide them, in the order `load` does. Focus is the caller's. The nodes are new
 * on every call, so a trial and the load after it share none. `strategies` is
 * what the hosts of a declared tree lay it out with. Returns the node this load
 * registered under an id, while the store still holds it. @internal
 */
export function loadPresetNodes(
  store: Store,
  entries: readonly PresetEntry[],
  load: PresetLoad,
  strategies?: StrategyRegistry,
): (id: NodeId) => Node | undefined {
  const declared = new Map(entries.map((entry) => [entry.node.id, entry]));
  const explicitPins: { id: NodeId; at: number }[] = [];
  const implicitPins: NodeId[] = [];
  const built = entries.map(({ node, parentId }) => {
    const id = asNodeId(node.id);
    if (store.truth.getNode(id)) throw new DuplicateNodeError(id);
    const { pinned, ...placement } = node.placement ?? {};
    const owner = parentId === undefined ? undefined : declared.get(parentId)?.node;
    if (owner && owner.allowsPinning !== false) {
      if (pinned === true) implicitPins.push(id);
      else if (typeof pinned === 'number') explicitPins.push({ id, at: pinned });
    }
    return createPresetNode(
      node,
      parentId,
      placement,
      load === 'declared' ? node.state : undefined,
    );
  });
  const lifecycles = new Map(built.map(({ id, lifecycle }) => [id, lifecycle]));
  const installations = new Map<NodeId, ReturnType<typeof strategyInstallation>>();
  const live = (id: NodeId) => {
    const node = store.truth.getNode(id);
    return node?.lifecycle === lifecycles.get(id) && node?.lifecycle.state !== 'destroyed'
      ? node
      : undefined;
  };
  const setState = ({ id, state }: PresetNode) => {
    if (state === undefined) return;
    const nodeId = asNodeId(id);
    const node = live(nodeId);
    const original = installations.get(nodeId);
    if (!node?.container || !original) return;
    const [, containerToken, strategyToken] = strategyInstallation(node.lifecycle);
    if (original[1] !== containerToken || original[2] !== strategyToken) return;
    if (load === 'declared') reconcileContainerState(store, nodeId, state);
    else store.setContainerState(nodeId, state, { force: true });
  };
  for (const [at, node] of built.entries()) {
    const parentId = node.membership?.parentId;
    if (parentId !== undefined && !live(parentId)?.container) continue;
    if (entries[at]!.node.state !== undefined) {
      installations.set(node.id, strategyInstallation(node.lifecycle));
    }
    store.registerNode(node);
    const registered = strategies && live(node.id);
    const strategy =
      registered &&
      containerStrategy(store, registered, {
        supplied: strategies,
        drawnBy: load === 'declared' ? strategies : undefined,
      });
    if (strategy) noteHeadlessStrategy(store, registered, strategy);
    if (load === 'forced') setState(entries[at]!.node);
  }
  const pinParent = (id: NodeId) => {
    const declaredParent = declared.get(id)?.parentId;
    const actualParent = live(id)?.membership?.parentId;
    if (actualParent === undefined || actualParent !== declaredParent) return;
    const container = live(actualParent)?.container;
    if (container?.allowsPinning) return container;
  };
  for (const { id, at } of explicitPins) {
    const parent = pinParent(id);
    if (!parent || at >= parent.childOrder.length) continue;
    if (load === 'declared') reconcilePinned(store, id, at);
    else store.setPinned(id, at, { force: true, preserveCell: true });
  }
  for (const id of implicitPins) {
    if (!pinParent(id)) continue;
    if (load === 'declared') reconcilePinned(store, id, true);
    else store.setPinned(id, undefined, { force: true });
  }
  const show = ({ id }: PresetNode) => {
    if (live(asNodeId(id))) store.showNode(asNodeId(id));
  };
  const hide = ({ id, hidden }: PresetNode) => {
    if (hidden && live(asNodeId(id))) store.hideNode(asNodeId(id), { force: true });
  };
  if (load === 'declared') {
    // React runs a pane's effects after its children's, and a container hides
    // its children once all of them are shown.
    const mount = (node: PresetNode) => {
      for (const child of node.children ?? []) mount(child);
      for (const child of node.children ?? []) hide(child);
      setState(node);
      show(node);
    };
    for (const { node, parentId } of entries) {
      if (parentId !== undefined) continue;
      mount(node);
      hide(node);
    }
  } else {
    for (const { node } of entries) show(node);
    // Stack fallback sees the complete, visible sibling order before hiding its active pane.
    for (const { node } of entries) hide(node);
  }
  return live;
}

/**
 * Lay out each container from the root to `path`'s last one at the box its
 * parent gives it, and note it, so what shows is asked at that size. Below a
 * container whose layout nothing can work out, no box is known and none is noted.
 */
function noteLayouts(
  store: Store,
  path: readonly NodeId[],
  viewport: Size,
  drawnBy: StrategyRegistry | undefined,
  restores: (() => void)[],
): void {
  let box: Size | undefined = viewport;
  for (const [at, id] of path.entries()) {
    const node = store.truth.getNode(id);
    const strategy = node && containerStrategy(store, node, { drawnBy });
    if (!node?.container || !strategy || !box) return;
    const { container } = node;
    const options = strategyOptions(container.config);
    try {
      const row = layoutRow(store.truth, id, { ...UNHOSTED, registry: drawnBy });
      const state = strategyStateFor(container, strategy, row.items, options);
      const note = noteHeadlessStrategy(
        store,
        node,
        strategy,
        {
          viewport: box,
          state,
          storedState: container.state,
          natural: undefined,
          includeChild: undefined,
          pointer: undefined,
          drag: undefined,
          registry: drawnBy,
        },
        'after-draw',
      );
      if (note) restores.push(note.restore);
      const next = path[at + 1];
      if (next === undefined) return;
      const rect = strategy
        .layout(layoutInput(row, UNHOSTED, { state, options, container: box }))
        .placements.get(next);
      box = rect && (rect.turn ?? rect);
    } catch (error) {
      trace('layout', `${strategy.name} threw laying out ${id} for initial focus: ${error}`);
      return;
    }
  }
}

/** Why `focus` cannot be entered where `store` shows it now, or undefined when it can. @internal */
export function initialFocusRefusal(
  store: Store,
  focus: NodeId,
  strategies: StrategyRegistry | undefined,
): string | undefined {
  const projection = { drawnBy: strategies };
  const refused = firstRefused(store.truth, focus, ENTERABLE, projection);
  if (!refused) return undefined;
  const { at, showing } = refused;
  const parent = store.truth.getParent(at);
  if (!parent) return `${at} is ${showing}`;
  switch (showing) {
    case 'unplaced': {
      const front = chosenChild(store.truth, parent, projection);
      return front === undefined
        ? `${parent.id} leaves ${at} out of its layout`
        : `${parent.id} shows ${front} instead of ${at}`;
    }
    case 'small':
      return `${parent.id} leaves ${at} too small to enter`;
    case 'collapsed':
      return `${parent.id} holds ${at} collapsed`;
    default:
      return `${at} is ${showing} in ${parent.id}`;
  }
}

/** Focus against the current layout, keeping its geometry available during any raise. */
export function focusPreset(
  store: Store,
  preset: Preset,
  focus: NodeId,
  drawnBy?: StrategyRegistry,
): string | undefined {
  const restores: (() => void)[] = [];
  const note = () => {
    const path: NodeId[] = [];
    for (
      let parent = store.truth.getParent(focus);
      parent;
      parent = store.truth.getParent(parent.id)
    ) {
      path.unshift(parent.id);
    }
    noteLayouts(store, path, preset.viewport, drawnBy, restores);
  };
  try {
    note();
    const refused = initialFocusRefusal(store, focus, drawnBy);
    if (refused !== undefined) return refused;
    store.focusNode(focus);
    note();
    return initialFocusRefusal(store, focus, drawnBy);
  } finally {
    for (const restore of restores.reverse()) restore();
  }
}

/** The error for an initial focus that `reason` rules out. @internal */
export function initialFocusError(preset: Preset, reason: string): Error {
  return new Error(
    `preset ${preset.id}: initialFocus ${preset.data?.initialFocus} cannot be entered: ${reason}`,
  );
}

/** Refuse an initial focus that names no leaf of the preset, or one it declares hidden. @internal */
export function assertPresetFocusTarget(preset: Preset, entries: readonly PresetEntry[]): void {
  const focus = preset.data?.initialFocus;
  if (focus === undefined) return;
  const declared = new Map(entries.map((entry) => [entry.node.id, entry]));
  const target = declared.get(focus);
  if (!target || target.node.strategy) {
    throw new Error(`preset ${preset.id}: initialFocus ${focus} must name a leaf in the preset`);
  }
  let current: PresetEntry | undefined = target;
  while (current) {
    if (current.node.hidden) {
      throw new Error(`preset ${preset.id}: initialFocus ${focus} is hidden`);
    }
    current = current.parentId === undefined ? undefined : declared.get(current.parentId);
  }
}

/**
 * Refuse an initial focus the loaded layout would not show, before either
 * loader registers a node: load the preset, ask, and take the load back.
 * `strategies` is the registry a provider hands the tree.
 */
export function assertPresetInitialFocus(
  preset: Preset,
  entries: readonly PresetEntry[],
  load: PresetLoad,
  store: Store,
  strategies?: StrategyRegistry,
): void {
  assertPresetFocusTarget(preset, entries);
  if (preset.data?.initialFocus === undefined) return;
  const focus = asNodeId(preset.data.initialFocus);
  const trial = runTrial(store, () => {
    loadPresetNodes(store, entries, load, strategies);
    return focusPreset(store, preset, focus, strategies);
  });
  // A load refused for its own reason is refused again, and reported, by the real one.
  if (trial.ok && trial.result !== undefined) throw initialFocusError(preset, trial.result);
}
