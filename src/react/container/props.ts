import type { CSSProperties, ReactNode } from 'react';
import type { ChildSort } from '../../child-sort.js';
import type { AcceptPolicy } from '../../dnd/DragEngine/index.js';
import type { DropIntent } from '../../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../../dnd/edgeScroll.js';
import type { ChildOrderCommit, FitMode, NodeId, View } from '../../index.js';
import type { ElementInput } from '../../view-dom.js';
import type { AffordanceRenderer } from '../affordances.js';
import type { DropIntentContext } from '../dnd/useDropIntentTarget.js';
import type { Chrome } from '../NodeRenderer.js';
import type { ContainerLayout } from '../useContainerLayout.js';

/** Live layout snapshot passed to function-form `overlay` callbacks. */
export interface OverlayContext extends ContainerLayout {
  /** ID of the affordance currently being dragged, or null. */
  draggingAffordanceId: string | null;
}

/** Draws custom chrome over the container using its current layout.
 * The callback runs in a stable render slot. Return a component for
 * overlay state or hooks. */
export type OverlayRenderer = (ctx: OverlayContext) => ReactNode;

interface ContainerBoxProps {
  /** The container node whose children to render. */
  parentId: NodeId;
  className?: string;
  style?: CSSProperties;
}

export interface StoreContainerProps extends ContainerBoxProps {
  /** Fixed viewport. Omit to auto-measure via ResizeObserver. */
  viewport?: { w: number; h: number };
  /** A `(args) => ReactNode` handler, or a role-keyed map (see `Chrome`). */
  chrome?: Chrome;
  children?: never;
  /**
   * Pan and zoom: the laid-out box is drawn translated by `x` / `y` and scaled
   * by `scale` about its top-left. Layout is unchanged — placements stay in
   * layout pixels — and every gesture inside divides its pointer deltas by the
   * scale, so a drag follows the pointer. Clipping the transformed box is the
   * consumer's, as with `scrollRef`.
   */
  view?: View;
  /**
   * Scale the designed `viewport` to fit the space the container is shown in:
   * `'contain'` shows all of it, centered; `'width'` fills the width and sizes
   * the frame's height to match. Renders a clipping frame that fills its parent
   * around the box, measures it, and derives the `view` — which it overrides.
   * Needs a `viewport`; without one there is no designed size to fit.
   */
  fit?: FitMode;
  /**
   * Let the `fit` frame show what the fitted box puts outside it, instead of
   * cropping to the designed `viewport`. The counterpart to
   * `.windease-zone--unclipped`, which the frame's own inline `overflow` would
   * otherwise override.
   *
   * A layout that deliberately leaves the box wants this: `swell` magnifies a
   * child and parts the run around it, so the ends of a full strip travel past
   * the edge, and a lifted child rises above the top. Sizing the viewport for
   * the deformation instead would shrink every child to buy room only one of
   * them ever uses.
   *
   * Ignored without `fit` — an unfitted container renders no frame.
   */
  unclipped?: boolean;
  /**
   * Let a drop onto the middle of a child stack the two into one tabbed
   * container rather than inserting beside it. Off by default: the gesture
   * restructures the tree, and a consumer with no tab strip drawn would end up
   * with children it cannot reach.
   *
   * Unset, it falls back to the container's `config.drop.stack`; set, `false`
   * included, it wins. `splitOnDrop` and `config.drop.split` pair the same way.
   */
  stackOnDrop?: boolean;
  /**
   * Let a drop in a cross-axis band of a child split that child: the child's
   * slot becomes a two-pane strip holding it and the dropped node. Off by
   * default, like `stackOnDrop`, because it restructures the tree.
   *
   * With `stackOnDrop` off the centre of a child still resolves to an insert —
   * the centre band is only carved for stacking — which is the "edges split,
   * everything else inserts" model a consumer without tabs wants.
   */
  splitOnDrop?: boolean;
  /**
   * What a prospective split draws.
   *
   * `'layout'` (default) lays the destination out as if the drop had happened:
   * the onto-pane shrinks to the half it will actually get and the dragged
   * node's rect fills the other, both placed by the strategy the group will be
   * created with. `'element'` leaves the onto-pane full-size and only draws
   * over it. Both position a `div.windease-split-preview` on the half the
   * dragged node would take; restyle it through that class. In CSS flow,
   * `'layout'` uses the same element overlay as `'element'`.
   *
   * `'none'` suppresses both the shade and relayout. Consumers can draw their own
   * through `<DragProvider dragOverlay>`, whose context carries the intent.
   *
   * The mode applies to every split this container resolves, including one onto
   * a pane of a nested container, whose own `splitPreview` is not read.
   */
  splitPreview?: 'none' | 'element' | 'layout';
  /**
   * Replace the built-in drop hit-test. Receives the measured child rects with
   * the dragged node already removed, the cursor, this container's own axis,
   * and the dragged node's id; returns what the drop means.
   *
   * Call `ctx.resolve(options)` to run the built-in resolver with different
   * bands while preserving wrapping, direction, and visible insertion indices.
   */
  dropIntent?: (ctx: DropIntentContext) => DropIntent | undefined;
  /**
   * The element that scrolls this container's content — the wrapper carrying
   * `overflow: auto`, not the box itself. Reports its offset so a pane's
   * visible position is what keyboard navigation compares. Without it a
   * scrolled container navigates against unscrolled positions.
   */
  scrollRef?: ElementInput;
  /**
   * Decide whether this container accepts a drop, overriding the strategy's
   * own `canAccept`. `true` accepts where the strategy would refuse, `false`
   * refuses, `undefined` defers to it.
   *
   * Order: `lock.accept`, then the container's `config.accepts`, then this, then
   * `strategy.canAccept`. The first two only refuse, and `true` here cannot
   * override either — for a declarative `false | { kinds, max }` rule, set
   * `accepts` in config instead of writing a callback.
   *
   * Runs on every drag `pointermove` — keep it O(items.length) or smaller.
   */
  acceptPolicy?: AcceptPolicy;
  /** Ramp shape for edge scrolling during a drag. Inert without `scrollRef`. */
  edgeScroll?: EdgeScrollOptions;
  /**
   * Rendered after children + affordances. Pass a function to read the live
   * layout (placements, affordances, viewport, draggingAffordanceId) — useful
   * for drop indicators, debug overlays, or readouts during resize.
   * This render callback runs in a stable slot. Put hooks in a component
   * returned by the callback.
   */
  overlay?: ReactNode | OverlayRenderer;
  /**
   * Settle animation duration in ms for children moving between placements.
   * Set to 0 to disable. Default 150. The library only animates position
   * (left/top/width/height); chrome handlers can layer their own. A render
   * whose viewport changed does not animate, so tiles follow a resize at once.
   */
  settleMs?: number;
  /**
   * Render the strategy's affordances (e.g. strip's resize gutter) as
   * interactive elements. `true` ships the default rect renderer with a
   * widened hit area and auto-suppresses the settle animation during drag.
   *
   * Pass a function to fully replace it per affordance — see
   * `AffordanceRenderArgs`. Custom renderers handle their own pointer
   * events. Call `onActive(true)` when a gesture starts and `onActive(false)`
   * when it ends, and the settle animation is suppressed for that gesture only.
   *
   * Default false.
   */
  affordances?: boolean | AffordanceRenderer;
  /**
   * Feed the strategy where the pointer is, so a layout can deform around it —
   * a dock that magnifies, a hand of cards that parts. Off by default, because
   * it re-runs the layout on every pointermove; turn it on only for a
   * container whose strategy reads the `pointer` input.
   *
   * `true` feeds it while the pointer is inside the container's box. `'panes'`
   * also feeds it while the pointer is on a pane drawn past that box, so a card
   * magnified out of its dock stays magnified under the pointer.
   */
  pointer?: boolean | 'panes';
  /**
   * When `affordances={true}`, pad the hit area by this many pixels in the
   * perpendicular direction so a 4px gutter becomes a wider grab target.
   * Visual placement (via `data-affordance` styling) is not affected.
   * Default 4.
   */
  affordanceHitPad?: number;
  /**
   * Pixels an arrow key moves a focused resize affordance. `Home` / `End` jump
   * to the affordance's reported minimum / maximum instead. Default 8.
   */
  affordanceKeyStep?: number;
  /**
   * Whether the affordances this container draws are tab stops: seams, and also
   * resize handles, title bands, window controls such as minimize and close, page
   * buttons and reveal handles. Stops on seams follow the WAI-ARIA window splitter
   * pattern and are tiring in a dock of many panes. Set false to keep the ARIA and
   * drop the stops, and give the keyboard another way to any control it needs. A
   * custom renderer receives the setting as `tabStop`. Default true.
   */
  affordanceTabStops?: boolean;
  /**
   * Take ownership of this container's child order. When set, a drop that
   * would change the order calls this with the order it *would* have produced
   * instead of writing it — commit it to your own store and re-render. A
   * proposal with `clearsCell` also releases the moved pane’s fixed grid cell.
   *
   * The controlled counterpart to `preserveStoreOrder`, which keeps a drop
   * without telling the host about it. Only library-mediated gestures are
   * intercepted: `store.reorderInParent` called directly still commits, since
   * that is the host acting on itself.
   */
  onChildOrderChange?: ChildOrderCommit;
  /** JSX children declare an order; a store-driven container has none to sort. */
  sort?: never;
}

export type DeclarativeContainerProps = ContainerBoxProps & {
  /** Fixed CSS size. Omit to fill the parent. This form measures and publishes no viewport. */
  viewport?: { w: number; h: number };
  /** Renders a declarative tree of Panel and Zone presets under parentId. */
  children: Exclude<ReactNode, undefined>;
  /**
   * How declared children order the container, as `<Zone sort>`. By default the store
   * follows JSX order and each child's `order`, except under `config.reorder` or
   * `config.raise`, where the user's arrangement stays. `preserveStoreOrder` always keeps
   * the store's. Inside a preset for the same node, that preset orders the children.
   */
  sort?: ChildSort;
} & {
  [K in Exclude<
    keyof StoreContainerProps,
    keyof ContainerBoxProps | 'children' | 'sort' | 'viewport'
  >]?: never;
};

/**
 * Props for {@link Container}.
 *
 * In the store-driven form, `viewport` fixes the layout size. With no
 * viewport, the container measures its box with ResizeObserver.
 *
 * In the declarative children form, `viewport` fixes the CSS size. Without
 * it, the box fills its parent. This form measures and publishes no viewport.
 */
export type ContainerProps = StoreContainerProps | DeclarativeContainerProps;

export const CONTAINER_BASE: CSSProperties = { position: 'relative' };
