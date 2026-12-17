import type {
  Affordance,
  LayoutResult,
  Overflow,
  PlacedRect,
  StickyInset,
} from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { View } from '../view.js';

/**
 * One layout pass's result as a host consumes it: where each child goes, what
 * is grabbable, what didn't fit, and the viewport it was computed against.
 * `viewport` is null before the host has reported a size, when `placements`
 * is empty rather than guessed.
 */
export interface ContainerLayout {
  placements: Map<NodeId, PlacedRect>;
  affordances: Affordance[];
  unplaced: NodeId[];
  /** Width hints for measuring withheld children. See `LayoutResult.unplacedMeasureWidths`. */
  unplacedMeasureWidths?: ReadonlyMap<NodeId, number>;
  viewport: { w: number; h: number } | null;
  /** True when these placements came from a `preview` input. */
  isPreview: boolean;
  /**
   * How far the placed content exceeds the viewport per axis, absent when it
   * fits. A binding sizes its inner box to `viewport + overflow` so a
   * scrolling wrapper has something to scroll, and offsets it by `left` / `top`
   * so content at negative coordinates lands inside that wrapper too.
   */
  overflow?: Overflow;
  /**
   * `'placed'` when these came from a strategy run, `'flow'` when the container
   * declared `hints.render: 'flow'` and the browser arranges its children. A
   * flow layout carries no placements, affordances or overflow — a binding
   * renders the children in order and lets CSS position them.
   */
  mode: 'placed' | 'flow';
  /**
   * Per-placement values the strategy attached and the core never read. Absent
   * unless the strategy emitted some. See `LayoutResult.channels`.
   */
  channels?: Map<NodeId, Record<string, number>>;
  /** Channel groups that describe rectangles in layout coordinates. */
  channelRects?: NonNullable<LayoutResult['channelRects']>;
  /**
   * Placements that stay in view while the container scrolls, with the inset
   * each holds from the visible edge. Absent unless the strategy emitted some.
   * A binding shows a listed child at
   * `stuckRect(placement, inset, toLayoutScroll(layout.scroll, layout.view), layout.viewport)`.
   * The scroll conversion puts the offset in layout pixels. The viewport
   * lets panes stick to the trailing edge.
   */
  sticky?: Map<NodeId, StickyInset>;
  /**
   * How far this container's content is scrolled away from its origin. Zero
   * unless a host reports otherwise through `setScroll`.
   *
   * Placements are unscrolled — the strategy lays out the whole extent and
   * knows nothing about what is on screen. A binding that needs a pane's
   * *visible* position subtracts this: each container answers for its own
   * scroll and the composition of the chain gives one space for the tree.
   */
  scroll: Readonly<{ x: number; y: number }>;
  /**
   * The pan and zoom this container is shown at. Identity unless a host
   * reports otherwise through `setView`.
   *
   * Like `scroll`, a presentation transform: placements are in layout pixels
   * whatever the view, and a binding scales the box it draws them in. A pointer
   * delta in screen pixels divides by `scale` before it reaches a strategy.
   */
  view: View;
}

/** What produced a controlled child's proposed placement. */
export interface PlacementChange {
  /** The gesture affordance, or `raise` when preserving a pane position during a raise. */
  affordanceId: string;
  /** The container the gesture ran in. */
  parentId: NodeId;
}

/**
 * Receives the placement a gesture *would* have written, for a child whose
 * placement the host owns. Registering one makes that child controlled: the
 * gesture no longer writes to the store, and the host commits by re-rendering.
 *
 * The bag is the whole placement as it would have stood, not just the keys the
 * gesture touched — a host that stored a patch would drift from the store's
 * copy on the first key a later gesture removes.
 */
export type PlacementCommit = (
  nextPlacement: Readonly<Record<string, unknown>>,
  change: PlacementChange,
) => void;

/** How `observeNatural` reads a child's content width. */
export interface NaturalOptions {
  /**
   * `'box'` (the default) reports the element's own laid-out width. `'max-content'`
   * reports the width its content takes unwrapped, read by briefly laying the
   * element out at `width: max-content`, so the element itself can stay at the
   * width layout gives it and wrap there.
   */
  width?: 'box' | 'max-content';
}
