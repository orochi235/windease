import { layoutInput, layoutRow } from '../layout-node-adapter.js';
import type { StrategyRegistry } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import type { Store } from '../store/index.js';
import { askPolicy } from '../store/transaction.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';
import { raiseModeFor } from './arrangement.js';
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

/** Independent of stacking order: a raise changes z and childOrder, not x/y. */
/** Project positions without publishing a frame or writing back strategy state. */
function cyclePlacements(store: Store, parent: Node, check: NavigationCheck) {
  const inputs = focusLayoutInputs(store, parent, check.strategies);
  const { strategy, viewport } = inputs;
  if (!strategy || !viewport || parent.hints?.render === 'flow') return undefined;
  const view = check.view ?? store.published;
  const options = strategyOptions(parent.container?.config);
  const drawn = drawnContainerState(view.getContainerState(parent.id), inputs.noted);
  const context = {
    ...inputs,
    strategy,
    options,
    drag: check.drag === undefined ? inputs.drag : (check.drag ?? undefined),
    stateNote: { state: drawn, storedState: view.getContainerState(parent.id) },
  };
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
  // Mixing old positions with new ones cannot give a coherent spatial order.
  let dated = true;
  const created = new Map([...store.truth.nodes.keys()].map((id, index) => [id, index]));
  const positions = leaves.map((id) => {
    if (geometry.isCurrent?.(id, view) === false) dated = false;
    return { id, rect: geometry.rectOf(id), index: created.get(id) ?? 0 };
  });
  return dated
    ? positions
        .sort((a, b) => {
          if (a.rect && b.rect) {
            return a.rect.y - b.rect.y || a.rect.x - b.rect.x || a.index - b.index;
          }
          return a.index - b.index;
        })
        .map(({ id }) => id)
    : navigableLeaves(store, geometry, check, undefined, (parent, children) => {
        const placements = cyclePlacements(store, parent, check);
        const byCreation = (a: NodeId, b: NodeId) => (created.get(a) ?? 0) - (created.get(b) ?? 0);
        if (placements && children.some((id) => placements.has(id))) {
          children.sort((a, b) => {
            const first = placements.get(a);
            const second = placements.get(b);
            if (first && second)
              return first.y - second.y || first.x - second.x || byCreation(a, b);
            if (first) return -1;
            if (second) return 1;
            return 0;
          });
        } else if (raiseModeFor(view, parent, check.strategies)) {
          children.sort(byCreation);
        }
      });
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
          const { items } = layoutRow(store.published, parentId, {
            natural: inputs.natural,
            drag: check.drag === undefined ? inputs.drag : (check.drag ?? undefined),
            includeChild: inputs.includeChild,
            pointer: inputs.pointer,
            registry: inputs.registry,
          });
          // A strategy has no say over a move from a pane it does not arrange.
          const options = strategyOptions(parent?.container?.config);
          const chosen = items.some((item) => item.id === from)
            ? strategy.navigate({
                items,
                from,
                direction: intent,
                options,
                ...(inputs.viewport ? { container: inputs.viewport } : {}),
                ...(inputs.pointer ? { pointer: inputs.pointer } : {}),
                state: strategyStateFor(
                  {
                    state: drawnContainerState(
                      store.published.getContainerState(parentId),
                      inputs.noted,
                    ),
                  },
                  strategy,
                  items,
                  options,
                ),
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
