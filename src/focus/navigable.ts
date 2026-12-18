import { type CollapseDrag, resolveCollapse } from '../collapse.js';
import { machineIdentity } from '../fsm.js';
import type { Size, StrategyRegistry } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { StoreView } from '../store/view.js';
import { arrangementOf } from './arrangement.js';
import { MIN_NAVIGABLE_PX } from './minimum-extent.js';
import {
  focusHost,
  focusLayoutInputs,
  hasCurrentFocusLayout,
  shownChildren,
} from './strategy-visibility.js';
import { isFocusable, rendersSubtree } from './successor.js';
import type { GeometrySource } from './types.js';

/** One navigation resolution uses the same drag and sibling projection throughout. */
export interface NavigationCheck {
  drag: CollapseDrag | null | undefined;
  strategies?: StrategyRegistry | undefined;
  /** The tree the panes are judged in. Navigation asks about the published one. */
  view?: StoreView;
  shown: Map<NodeId, { ids: ReadonlySet<NodeId> | undefined; authoritative: boolean }>;
}

export function navigationCheck(
  geometry: GeometrySource,
  strategies?: StrategyRegistry,
): NavigationCheck {
  return { drag: geometry.activeDrag?.(), strategies, shown: new Map() };
}

/** Whether the host can measure a pane large enough for navigation. */
export function hasNavigableRect(geometry: GeometrySource, id: NodeId): boolean {
  return usableRect(geometry.rectOf(id));
}

/** Whether a box is large enough to enter. */
export function usableRect<T extends Size>(rect: T | null): rect is T {
  return rect !== null && rect.w >= MIN_NAVIGABLE_PX && rect.h >= MIN_NAVIGABLE_PX;
}

/** Whether a measured pane has a usable rect and is open in its layout. */
export function hasReachableRect(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  projectionAlreadyChecked = false,
  check = navigationCheck(geometry),
): boolean {
  const rect = geometry.rectOf(id);
  return usableRect(rect) && isOpenPane(store, geometry, id, rect, check, projectionAlreadyChecked);
}

function isOpenPane(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  rect: ReturnType<GeometrySource['rectOf']>,
  check: NavigationCheck,
  projectionAlreadyChecked = false,
): boolean {
  const placed = geometry.isPlaced?.(id);
  if (placed === false) return false;
  const collapsed = geometry.isCollapsed?.(id) ?? rect?.collapsed;
  const { view = store.published } = check;
  const parent = view.getParent(id);
  if (parent?.hints?.render === 'flow') return collapsed !== true;
  const drag =
    check.drag === undefined && parent ? focusHost(store, parent.id)?.drag() : check.drag;
  let shown: ReadonlySet<NodeId> | undefined;
  if (parent && !projectionAlreadyChecked) {
    let visible = check.shown.get(parent.id);
    if (!visible) {
      visible = {
        ids: shownChildren(view, parent, {
          navigation: { drag: check.drag },
          strategies: check.strategies,
        }),
        authoritative: hasCurrentFocusLayout(store, parent, check.strategies),
      };
      check.shown.set(parent.id, visible);
    }
    shown = visible.ids;
    if (shown && !shown.has(id)) {
      if (visible.authoritative) return false;
      // An undrawn row leaves a pane out for its own size or because it is held
      // collapsed. Only the collapse is for the geometry to settle.
      if (
        focusLayoutInputs(store, parent, check.strategies).strategy?.arranges === 'row' &&
        resolveCollapse(view, { id, ...(drag ? { drag } : {}) }) === null
      )
        return false;
    }
  }
  if (collapsed === false) return true;

  const held = resolveCollapse(view, { id, ...(drag ? { drag } : {}) });
  if (held && drag && held.extent >= MIN_NAVIGABLE_PX) {
    const resting = resolveCollapse(view, { id });
    if (resting !== null && held.extent > resting.extent) return true;
  }
  if (collapsed === true) return false;
  if (held === null && (rect || placed === true)) return true;
  if (held && !rect) return false;
  if (shown) return shown.has(id);
  if (held === null || !parent) return true;
  // A row draws a collapsed pane at its held extent, which is too small to enter.
  const node = view.getNode(id);
  const { strategy } = focusLayoutInputs(store, parent, check.strategies);
  const arrangement = arrangementOf(view, parent, parent.container?.config, strategy);
  return !(node && arrangement?.arranges === 'row' && arrangement.includes(node));
}

/** An unmeasured ancestor can contain measured panes. A closed box cannot. */
export function canNavigateWithin(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check = navigationCheck(geometry),
): boolean {
  const bounds = geometry.rectOf(id);
  return (bounds === null || usableRect(bounds)) && isOpenPane(store, geometry, id, bounds, check);
}

/** Navigation needs both a published pane and a still-eligible live node. */
export function isNavigationFocusable(store: Store, id: NodeId): boolean {
  if (store.published.getNode(id)?.lifecycle.state !== 'visible' || !isFocusable(store.truth, id))
    return false;
  const published = store.published.getAncestors(id);
  const live = store.truth.getAncestors(id);
  return (
    published.length === live.length &&
    published.every((node, index) => {
      const now = live[index];
      // A replacement can reuse the ID its published predecessor was drawn under.
      return (
        now !== undefined &&
        machineIdentity(node.lifecycle) === machineIdentity(now.lifecycle) &&
        rendersSubtree(node)
      );
    })
  );
}

export function canNavigateTo(
  store: Store,
  geometry: GeometrySource,
  id: NodeId,
  check = navigationCheck(geometry),
): boolean {
  return (
    isNavigationFocusable(store, id) &&
    hasReachableRect(store, geometry, id, false, check) &&
    store.published
      .getAncestors(id)
      .every((node) => node.id === id || canNavigateWithin(store, geometry, node.id, check))
  );
}

/**
 * Every leaf that can currently take focus, in document order. Hidden and
 * destroyed subtrees are excluded, as are nodes with no measurable rect —
 * which is what keeps a zero-size or unplaced pane out of the tab ring.
 */
export function navigableLeaves(
  store: Store,
  geometry: GeometrySource,
  check = navigationCheck(geometry),
): NodeId[] {
  const out: NodeId[] = [];
  const walk = (ids: readonly NodeId[]): void => {
    for (const nid of ids) {
      const node = store.published.getNode(nid);
      if (!node || !rendersSubtree(node) || geometry.isPlaced?.(nid) === false) continue;
      const children = store.published
        .getChildren(nid)
        .filter((child) => {
          const live = store.truth.getNode(child.id);
          return (
            live?.membership?.parentId === nid && rendersSubtree(child) && rendersSubtree(live)
          );
        })
        .map((child) => child.id);
      if (children.length > 0) {
        if (!canNavigateWithin(store, geometry, nid, check)) continue;
        const before = out.length;
        walk(children);
        if (out.length > before) continue;
      }
      if (!canNavigateTo(store, geometry, nid, check)) continue;
      out.push(nid);
    }
  };
  walk(store.published.rootIds);
  return out;
}
