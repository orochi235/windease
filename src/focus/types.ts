import type { CollapseDrag } from '../collapse.js';
import type { PlacedRect, Size } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { PagePane } from '../space.js';
import type { StoreView } from '../store/view.js';

/** Where a node sits, in one coordinate space shared by the whole tree. The
 *  resolver never measures — a host supplies this. */
export interface GeometrySource {
  /** A box measured on the page, or a placement where the tree is one container. */
  rectOf(id: NodeId): PlacedRect | PagePane | null;
  /** Container extent in layout pixels, or undefined when unknown. */
  layoutViewport?(id: NodeId): Size | undefined;
  /** False when this pane cannot take focus in the host’s current focus scope. */
  isInFocusScope?(id: NodeId): boolean;
  /** Whether the parent placed this node, or undefined when placement is unknown. */
  isPlaced?(id: NodeId): boolean | undefined;
  /** Whether the layout holds this pane collapsed, or undefined if unknown. */
  isCollapsed?(id: NodeId): boolean | undefined;
  /**
   * Whether this pane was last measured from the arrangement `view` holds, or
   * undefined if unknown. A measurement from an earlier one cannot close a pane
   * the layout now shows. A source without this is taken to be current.
   */
  isCurrent?(id: NodeId, view: StoreView): boolean | undefined;
  /** The active layout drag, when it can open an empty container. */
  activeDrag?(): CollapseDrag | null;
}

/**
 * A requested focus move. `next`/`prev` walk siblings and stop at their
 * ends; `first`/`last` select the endpoints of that same group.
 * `cycleNext`/`cyclePrev` wrap across roots in spatial order, breaking
 * coordinate ties by creation order. The four directions resolve geometrically.
 */
export type NavIntent =
  'next' | 'prev' | 'first' | 'last' | 'left' | 'right' | 'up' | 'down' | 'cycleNext' | 'cyclePrev';

/** The subset of {@link NavIntent} that is resolved by geometry. */
export type NavDirection = 'left' | 'right' | 'up' | 'down';

/** Reflects model focus onto whatever the host platform's focus is. The DOM
 *  implementation moves the caret; a canvas host draws a ring. Input flows the
 *  other way through store methods, so it needs no surface here. */
export interface FocusAdapter {
  present(id: NodeId | null): void;
  announce(text: string): void;
}
