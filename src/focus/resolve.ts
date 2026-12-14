import { getPublishedChildren, projectContainerChildren } from '../layout-node-adapter.js';
import type { LayoutStrategy, Rect } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import { hasReachableRect, navigableLeaves } from './navigable.js';
import { isFocusable, isWithin } from './successor.js';
import type { GeometrySource, NavDirection, NavIntent } from './types.js';

/** Input to {@link resolveNavigation} and to a {@link NavigationPolicy}. */
export interface ResolveInput {
  store: Store;
  from: NodeId;
  intent: NavIntent;
  geometry: GeometrySource;
  strategies?: ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;
}

const center = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** Cross-axis drift costs less than primary-axis distance, so a node straight
 *  ahead beats a nearer one far off to the side. */
const CROSS_AXIS_PENALTY = 2;

function directional(
  store: Store,
  from: NodeId,
  direction: NavDirection,
  geometry: GeometrySource,
): NodeId | null {
  const source = geometry.rectOf(from);
  if (!source) return null;
  const origin = center(source);

  let best: { id: NodeId; score: number } | null = null;
  for (const candidate of navigableLeaves(store, geometry)) {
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

    const score = primary + CROSS_AXIS_PENALTY * cross;
    if (!best || score < best.score) best = { id: candidate, score };
  }
  return best ? best.id : null;
}

function siblingsOf(store: Store, from: NodeId): readonly NodeId[] {
  const node = store.getNode(from);
  if (!node) return [];
  const parentId = node.membership?.parentId;
  return parentId === undefined
    ? store.rootIds
    : getPublishedChildren(store, parentId).map((c) => c.id);
}

function acceptsOverride(store: Store, geometry: GeometrySource, id: NodeId): boolean {
  return (
    isFocusable(store, id) &&
    hasReachableRect(store, geometry, id) &&
    store.getAncestors(id).every((node) => geometry.isPlaced?.(node.id) !== false)
  );
}

/** Independent of stacking order: a raise changes z and childOrder, not x/y. */
export function cycleOrder(store: Store, geometry: GeometrySource): NodeId[] {
  const created = new Map([...store.nodesTruth.keys()].map((id, index) => [id, index]));
  return navigableLeaves(store, geometry)
    .map((id) => ({ id, rect: geometry.rectOf(id), index: created.get(id) ?? 0 }))
    .sort((a, b) => {
      if (a.rect && b.rect) {
        return a.rect.y - b.rect.y || a.rect.x - b.rect.x || a.index - b.index;
      }
      return a.index - b.index;
    })
    .map(({ id }) => id);
}

function builtinResolve({
  store,
  from,
  intent,
  geometry,
  strategies,
}: ResolveInput): NodeId | null {
  switch (intent) {
    case 'left':
    case 'right':
    case 'up':
    case 'down': {
      const parentId = store.getNode(from)?.membership?.parentId;
      const parent = parentId === undefined ? undefined : store.getNode(parentId);
      const strategy = parent?.container ? strategies?.get(parent.container.strategyId) : undefined;
      if (strategy?.navigate && parentId !== undefined) {
        const { items } = projectContainerChildren(
          store,
          parentId,
          undefined,
          geometry.activeDrag?.() ?? undefined,
        );
        let chosen: string | null | undefined;
        try {
          chosen = strategy.navigate({
            items,
            from,
            direction: intent,
            options: (parent?.container?.config ?? {}) as Record<string, unknown>,
          });
        } catch (err) {
          trace('workspace', `${strategy.name}.navigate threw, using geometry: ${err}`);
          chosen = undefined;
        }
        if (chosen === null) return null;
        if (chosen !== undefined) {
          const id = chosen as NodeId;
          if (acceptsOverride(store, geometry, id)) return id;
          trace(
            'workspace',
            `${strategy.name}.navigate returned unusable ${chosen}, using geometry`,
          );
        }
      }
      return directional(store, from, intent, geometry);
    }
    case 'next':
    case 'prev': {
      const row = siblingsOf(store, from);
      const at = row.indexOf(from);
      if (at < 0) return null;
      const candidates = intent === 'next' ? row.slice(at + 1) : row.slice(0, at).reverse();
      const navigable = new Set(navigableLeaves(store, geometry));
      if (
        !navigable.has(from) &&
        !(isFocusable(store, from) && [...navigable].some((id) => isWithin(store, id, from)))
      ) {
        return null;
      }
      return candidates.find((id) => navigable.has(id)) ?? null;
    }
    case 'first':
    case 'last': {
      const navigable = new Set(navigableLeaves(store, geometry));
      const row = siblingsOf(store, from).filter((id) => navigable.has(id));
      const to = intent === 'first' ? row[0] : row[row.length - 1];
      return to !== undefined && to !== from ? to : null;
    }
    case 'cycleNext':
    case 'cyclePrev': {
      const all = cycleOrder(store, geometry);
      if (all.length === 0) return null;
      const at = all.indexOf(from);
      if (at < 0) return (intent === 'cycleNext' ? all[0] : all.at(-1)) ?? null;
      const step = intent === 'cycleNext' ? 1 : -1;
      return all[(at + step + all.length) % all.length] ?? null;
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
  const policy = store.navigationPolicy;
  if (!policy || consulting.has(store)) return builtinResolve(input);
  let chosen: NodeId | null | undefined;
  consulting.add(store);
  try {
    chosen = policy(input);
  } catch (err) {
    trace('workspace', `navigation policy threw, using built-in: ${err}`);
    chosen = undefined;
  } finally {
    consulting.delete(store);
  }
  if (chosen != null && !acceptsOverride(store, input.geometry, chosen)) {
    trace('workspace', `navigation policy returned unusable ${chosen}, using built-in`);
    chosen = undefined;
  }
  if (chosen !== undefined) return chosen;
  return builtinResolve(input);
}
