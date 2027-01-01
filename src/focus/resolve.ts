import { layoutInput, layoutRow } from '../layout-node-adapter.js';
import type { Rect, StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import type { Store } from '../store/index.js';
import { askPolicy } from '../store/transaction.js';
import type { StoreView } from '../store/view.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';
import { desktopArrangement, raiseModeFor } from './arrangement.js';
import {
  canNavigateFromStrategy,
  canNavigateTo,
  isNavigationFocusable,
  type NavigationCheck,
  navigableLeaves,
  navigationCheck,
} from './navigable.js';
import { drawnContainerState, focusLayoutInputs, navigationHost } from './strategy-visibility.js';
import type { GeometrySource, NavDirection, NavIntent } from './types.js';

/** Input to {@link resolveNavigation} and to a {@link NavigationPolicy}. */
export interface ResolveInput {
  store: Store;
  /** Current model focus, or null when cycling starts without a selection. */
  from: NodeId | null;
  intent: NavIntent;
  geometry: GeometrySource;
  /** The ContainerHost that rendered the source pane, when known. */
  sourceHost?: object | undefined;
  strategies?: StrategyRegistry;
}

const center = (r: NonNullable<ReturnType<GeometrySource['rectOf']>>) => ({
  x: r.x + r.w / 2,
  y: r.y + r.h / 2,
});

/** A pixel of cross-axis drift adds half the cost of a pixel of forward travel. */
const CROSS_AXIS_PENALTY = 0.5;

function directional(
  store: Store,
  from: NodeId,
  direction: NavDirection,
  geometry: GeometrySource,
  check: NavigationCheck,
): NodeId | null {
  const view = check.view ?? store.published;
  if (geometry.isCurrent?.(from, view) === false) return null;
  const source = geometry.rectOf(from);
  if (!source) return null;
  const origin = center(source);

  let best: { id: NodeId; score: number } | null = null;
  const candidates = navigableLeaves(
    store,
    geometry,
    check,
    (id) => geometry.isCurrent?.(id, view) !== false,
  );
  for (const candidate of candidates) {
    if (candidate === from) continue;
    const r = geometry.rectOf(candidate);
    if (!r) continue;
    const c = center(r);
    const dx = c.x - origin.x;
    const dy = c.y - origin.y;

    let primary: number;
    let cross: number;
    if (direction === 'left') {
      if (dx >= 0) continue;
      primary = -dx;
      cross = Math.abs(dy);
    } else if (direction === 'right') {
      if (dx <= 0) continue;
      primary = dx;
      cross = Math.abs(dy);
    } else if (direction === 'up') {
      if (dy >= 0) continue;
      primary = -dy;
      cross = Math.abs(dx);
    } else {
      if (dy <= 0) continue;
      primary = dy;
      cross = Math.abs(dx);
    }

    // Prefer travel in the requested direction over a nearly sideways move.
    const score = primary + CROSS_AXIS_PENALTY * cross + Math.max(0, cross - primary);
    if (!best || score < best.score) best = { id: candidate, score };
  }
  return best ? best.id : null;
}

function siblingsOf(store: Store, from: NodeId): readonly NodeId[] {
  const node = store.published.getNode(from);
  if (!node) return [];
  const parentId = node.membership?.parentId;
  return parentId === undefined
    ? store.published.rootIds
    : store.published.getChildren(parentId).map((c) => c.id);
}

type StrategyInputs = ReturnType<typeof focusLayoutInputs> & {
  strategy: NonNullable<ReturnType<typeof focusLayoutInputs>['strategy']>;
};

function navigationRowContext(
  parent: Node,
  inputs: StrategyInputs,
  view: StoreView,
  check: NavigationCheck,
) {
  const storedState = view.getContainerState(parent.id);
  return {
    ...inputs,
    options: strategyOptions(parent.container?.config),
    drag: check.drag === undefined ? inputs.drag : (check.drag ?? undefined),
    stateNote: { state: drawnContainerState(storedState, inputs.noted), storedState },
  };
}

/** Project positions without publishing a frame or writing back strategy state. */
function cyclePlacements(
  store: Store,
  parent: Node,
  check: NavigationCheck,
  geometry: GeometrySource,
) {
  const host = navigationHost(store, parent.id, check.sourceHost, check.strategies);
  const inputs = focusLayoutInputs(store, parent, check.strategies, host);
  const { strategy } = inputs;
  const viewport =
    inputs.viewport ??
    (geometry.layoutViewport ? geometry.layoutViewport(parent.id) : geometry.rectOf(parent.id));
  if (!strategy || !viewport || parent.hints?.render === 'flow') return undefined;
  const view = check.view ?? store.published;
  const context = navigationRowContext(parent, { ...inputs, strategy }, view, check);
  const {
    options,
    stateNote: { state: drawn },
  } = context;
  try {
    const row = layoutRow(view, parent.id, context);
    const state = strategyStateFor({ state: drawn }, strategy, row.items, options);
    return strategy.layout(layoutInput(row, context, { container: viewport, state, options }))
      .placements;
  } catch (error) {
    trace('workspace', `${strategy.name}.layout threw while resolving focus order: ${error}`);
    return undefined;
  }
}

export function cycleOrder(
  store: Store,
  geometry: GeometrySource,
  check = navigationCheck(geometry),
): NodeId[] {
  const view = check.view ?? store.published;
  const leaves = navigableLeaves(store, geometry, check);
  const created = new Map([...store.truth.nodes.keys()].map((id, index) => [id, index]));
  const byCreation = (a: NodeId, b: NodeId) => (created.get(a) ?? 0) - (created.get(b) ?? 0);
  const current = (id: NodeId) => geometry.isCurrent?.(id, view) !== false;
  const currentBox = (id: NodeId) => (current(id) ? geometry.rectOf(id) : null);
  const positions = leaves.map((id) => {
    const dated = current(id);
    return { id, rect: dated ? geometry.rectOf(id) : null, current: dated };
  });
  if (positions.every((entry) => entry.current))
    return positions
      .sort(
        (a, b) =>
          (a.rect && b.rect ? a.rect.y - b.rect.y || a.rect.x - b.rect.x : 0) ||
          byCreation(a.id, b.id),
      )
      .map(({ id }) => id);

  // Keep projected positions local to their container. Its current box can order
  // the block in page space even when the children have no current positions.
  type CycleBox = Pick<Rect, 'x' | 'y'>;
  const blocks = new Map<NodeId, CycleBox | null>();
  for (const entry of positions) {
    if (entry.current) continue;
    let id = entry.id;
    let rect = null;
    for (let parent = view.getParent(id); parent; parent = view.getParent(id)) {
      id = parent.id;
      rect = currentBox(id);
      if (rect) break;
    }
    blocks.set(id, rect);
  }
  const traversal = navigableLeaves(store, geometry, check, undefined, (parent, children) => {
    const boxes = new Map<NodeId, Pick<Rect, 'x' | 'y'>>();
    for (const id of children) {
      if (geometry.isCurrent?.(id, view) === false) break;
      const rect = geometry.rectOf(id);
      if (!rect) break;
      boxes.set(id, rect);
    }
    const placements =
      boxes.size === children.length
        ? boxes
        : parent && cyclePlacements(store, parent, check, geometry);
    if (placements && children.some((id) => placements.get(id))) {
      children.sort((a, b) => {
        const first = placements.get(a);
        const second = placements.get(b);
        if (first && second) return first.y - second.y || first.x - second.x || byCreation(a, b);
        if (first) return -1;
        if (second) return 1;
        return 0;
      });
    } else if (
      parent &&
      parent.hints?.render !== 'flow' &&
      raiseModeFor(view, parent, check.strategies)
    ) {
      const desktop = desktopArrangement(view, parent, check.strategies)?.[0];
      if (
        !desktop ||
        children.some((id) => {
          const child = view.getNode(id);
          return child && !desktop.holds(child);
        })
      )
        children.sort(byCreation);
    }
  });
  type Entry = { id: NodeId; rect: CycleBox | null; children?: Entry[] };
  const roots: Entry[] = [];
  const groups = new Map<NodeId, Entry[]>();
  const siblingsOf = (id: NodeId): Entry[] => {
    for (let parent = view.getParent(id); parent; parent = view.getParent(parent.id)) {
      if (!blocks.has(parent.id)) continue;
      let entries = groups.get(parent.id);
      if (!entries) {
        entries = [];
        groups.set(parent.id, entries);
        siblingsOf(parent.id).push({
          id: parent.id,
          rect: blocks.get(parent.id) ?? null,
          children: entries,
        });
      }
      return entries;
    }
    return roots;
  };
  for (const id of traversal) siblingsOf(id).push({ id, rect: currentBox(id) });
  const order: NodeId[] = [];
  const visit = (entries: Entry[]) => {
    // Keep unmeasured entries in their traversal slots within each local block.
    const measured = entries.filter((entry) => entry.rect !== null);
    measured.sort(
      (a, b) => a.rect!.y - b.rect!.y || a.rect!.x - b.rect!.x || byCreation(a.id, b.id),
    );
    let next = 0;
    for (const entry of entries) {
      const unit = entry.rect ? measured[next++]! : entry;
      if (unit.children) visit(unit.children);
      else order.push(unit.id);
    }
  };
  roots.sort((a, b) => Number(b.rect !== null) - Number(a.rect !== null));
  visit(roots);
  return order;
}

function builtinResolve(
  { store, from, intent, geometry, strategies, sourceHost }: ResolveInput,
  check: NavigationCheck,
): NodeId | null {
  if (intent === 'cycleNext' || intent === 'cyclePrev') {
    const all = cycleOrder(store, geometry, check);
    if (all.length === 0) return null;
    const at = from === null ? -1 : all.indexOf(from);
    if (at < 0) return (intent === 'cycleNext' ? all[0] : all.at(-1)) ?? null;
    const step = intent === 'cycleNext' ? 1 : -1;
    return all[(at + step + all.length) % all.length] ?? null;
  }
  if (from === null) return null;
  switch (intent) {
    case 'left':
    case 'right':
    case 'up':
    case 'down': {
      if (!isNavigationFocusable(store, from, { check, geometry })) return null;
      const parentId = store.published.getNode(from)?.membership?.parentId;
      const parent = parentId === undefined ? undefined : store.published.getNode(parentId);
      const inputs =
        parent?.container && parent.hints?.render !== 'flow'
          ? focusLayoutInputs(
              store,
              parent,
              strategies,
              navigationHost(store, parent.id, sourceHost, strategies),
            )
          : undefined;
      const strategy = inputs?.strategy;
      if (strategy?.navigate && inputs && parent && parentId !== undefined) {
        try {
          const context = navigationRowContext(
            parent,
            { ...inputs, strategy },
            store.published,
            check,
          );
          const { items, hidden } = layoutRow(store.published, parentId, context);
          // A strategy has no say over a move from a pane it does not arrange.
          const { options } = context;
          const chosen = items.some((item) => item.id === from)
            ? strategy.navigate({
                items,
                ...(hidden.length ? { hidden } : {}),
                from,
                direction: intent,
                options,
                ...(inputs.viewport ? { container: inputs.viewport } : {}),
                ...(inputs.pointer ? { pointer: inputs.pointer } : {}),
                state: strategyStateFor(context.stateNote, strategy, items, options),
              })
            : undefined;
          if (chosen === null) return null;
          if (chosen !== undefined) {
            const id = chosen as NodeId;
            const branch = store.published
              .getAncestors(id)
              .find((node) => node.membership?.parentId === parentId);
            if (
              items.some((item) => item.id === (branch?.id ?? id)) &&
              canNavigateFromStrategy(store, geometry, id, check, parent, inputs.host)
            )
              return id;
            trace(
              'workspace',
              `${strategy.name}.navigate returned unusable ${chosen}, using geometry`,
            );
          }
        } catch (err) {
          trace('workspace', `${strategy.name}.navigate threw, using geometry: ${err}`);
        }
      }
      return directional(store, from, intent, geometry, check);
    }
    case 'next':
    case 'prev': {
      const row = siblingsOf(store, from);
      const at = row.indexOf(from);
      if (at < 0 || !isNavigationFocusable(store, from)) return null;
      const candidates = intent === 'next' ? row.slice(at + 1) : row.slice(0, at).reverse();
      return candidates.find((id) => canNavigateTo(store, geometry, id, check)) ?? null;
    }
    case 'first':
    case 'last': {
      if (!isNavigationFocusable(store, from)) return null;
      const row = siblingsOf(store, from).filter((id) => canNavigateTo(store, geometry, id, check));
      const to = intent === 'first' ? row[0] : row[row.length - 1];
      return to !== undefined && to !== from ? to : null;
    }
    default:
      return null;
  }
}

/**
 * Replaces the built-in navigation resolution. Return an id to choose it,
 * `null` to refuse the move, or `undefined` to fall through to
 * `strategy.navigate` and then to geometry.
 *
 * A returned id must name a focusable, visible node with usable geometry — the React focus binding
 * focuses whatever comes back. Anything else is traced and treated as
 * `undefined`.
 */
export type NavigationPolicy = (input: ResolveInput) => NodeId | null | undefined;

/** A policy that calls back into `resolveNavigation` would otherwise recurse
 *  forever; the re-entrant call answers from the built-in instead. */
const consulting = new WeakSet<Store>();

/**
 * Resolve a navigation intent to the node that should take focus, or `null`
 * when the intent is dead. Consults the store's `navigationPolicy`
 * when one is set, then the target container's strategy, then geometry.
 *
 * A policy or a `strategy.navigate` that throws, or answers with something
 * that isn't a focusable node, is traced and ignored in favor of the next
 * resolution down — navigation degrades rather than breaking.
 */
export function resolveNavigation(input: ResolveInput): NodeId | null {
  const { store } = input;
  const check = navigationCheck(input.geometry, input.strategies);
  check.sourceHost = input.sourceHost;
  const policy = store.navigationPolicy;
  if (!policy || consulting.has(store)) return builtinResolve(input, check);
  let chosen: NodeId | null | undefined;
  consulting.add(store);
  try {
    chosen = askPolicy(
      store,
      () => policy(input),
      () => undefined,
    );
  } catch (err) {
    trace('workspace', `navigation policy threw, using built-in: ${err}`);
    chosen = undefined;
  } finally {
    consulting.delete(store);
  }
  if (chosen != null && !canNavigateTo(store, input.geometry, chosen, check)) {
    trace('workspace', `navigation policy returned unusable ${chosen}, using built-in`);
    chosen = undefined;
  }
  if (chosen !== undefined) return chosen;
  return builtinResolve(input, check);
}
