import type { ConfigConflict, ConfigSpec } from './layout/config-check.js';
import type { LockSet } from './lock.js';
import type { NodeHints, NodeId } from './node.js';
import type { PreviewOutcome } from './preview-outcome.js';
import type { LayoutPoint, space } from './space.js';
import type { Store } from './store/index.js';

/** A layout item's identifier. Plain `string`, not `NodeId`: strategies run
 *  over items that need not come from a store. */
export type ItemId = string;

/** A placement patch returned by a strategy. Pinning is owned by the store. */
export type StrategyPlacementPatch = Readonly<Record<string, unknown>> & { pinned?: never };

/** One child's placement patch proposed by a strategy's affordance handler. */
export interface PlacementProposal {
  id: NodeId;
  patch: StrategyPlacementPatch;
}
/** Position and extent, in the container's coordinate space. Origin is the
 *  container's top-left, not the viewport's.
 *
 *  Every rect carries its depth. Use `z: 0` for a planar rectangle. */
export type Rect = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  /** Type-only: a box measured in another space is not assignable here. */
  readonly [space]?: 'layout';
};
/** The part of a container's layout in view: its scroll in layout pixels,
 *  converted through any pan and zoom, and the viewport's size. */
export type VisibleRect = Readonly<{
  x: number;
  y: number;
  w: number;
  h: number;
  [space]?: 'layout';
}>;
/** A width/height pair with no position. */
export type Size = { w: number; h: number };
/** The drawn box of a turned child, carried beside the rect reserved for it. */
export type Turn = { deg: number; w: number; h: number };
/**
 * A rect a strategy placed a child at. `turn` is present only when the child
 * declared `hints.turn` and the strategy honors it: the rect is then the
 * axis-aligned box *reserved* for the rotation, and `turn` is the smaller box
 * the child is actually drawn at, centered in that rect and rotated `deg` about
 * its center.
 *
 * Hit-testing reads `x`/`y`/`w`/`h` as always. That over-reports a turned
 * child's corners, which is accepted: a drop near the corner of a tilted card
 * lands on the card.
 */
export type PlacedRect = Rect & {
  turn?: Turn;
  /**
   * The child is an empty container the collapse policy holds at this extent.
   * A host clips what it draws to the rect: chrome made for a full pane has
   * borders and padding that a box this small cannot hold.
   */
  collapsed?: true;
};

/**
 * One child as a strategy sees it: an id plus the hints, measurements and
 * placement intent needed to size it. Projected from a `Node` by
 * `nodeToLayoutItem`, but constructible by hand — strategies are pure
 * functions over these and never touch a store or the DOM.
 */
/** A grid coordinate and, for displacing drops, its priority among cells in
 *  the same row. Larger values pack first. */
export interface LayoutCell {
  col: number;
  row: number;
  priority?: number;
  /** In a compact grid, place this drop immediately before the named child in the same row. */
  before?: string;
  flowBefore?: never;
}

/** A grid drop either reserves a cell or inserts before a flowed child. */
export type LayoutDropCell =
  | LayoutCell
  | {
      /** Optional column aimed at by the pointer. Landing uses the anchor. */
      col?: number;
      /** Optional row aimed at by the pointer. Landing uses the anchor. */
      row?: number;
      /** Insert before this flowed pane without reserving a cell. */
      flowBefore: ItemId;
      priority?: never;
      before?: never;
    };

/** A child's placement in one parent, as {@link LayoutItem.placement} carries it. */
export interface LayoutPlacement {
  size?: { w?: number; h?: number };
  span?: { cols?: number; rows?: number };
  share?: number | { w?: number; h?: number };
  /** Floor in layout pixels along the containing strip’s main axis. A fixed
   *  placement extent on that axis may be smaller than this floor. */
  minMain?: number;
  fill?: boolean;
  cell?: LayoutCell;
  [key: string]: unknown;
}

/** @internal */
export const drawnResizeLock = Symbol('drawnResizeLock');
export const descendantDestroyLock = Symbol('descendantDestroyLock');

export interface LayoutItem {
  /** @internal Resize lock of the record that supplied this item’s geometry. */
  [drawnResizeLock]?: boolean;
  [descendantDestroyLock]?: true;
  /** The source node’s kind, when projected from a store. */
  kind?: string;
  id: ItemId;
  hints?: {
    minSize?: Size;
    /** Ceiling honored by `stripStrategy` along its main axis. */
    maxSize?: Size;
    preferredSize?: Size;
    /** @internal Axis of an inherited intrinsic footprint in a mixed strip. */
    reservePreferredSize?: keyof Size;
    /** Width ÷ height to keep when scaled. See `NodeHints`. */
    aspect?: number;
    /** Degrees the child is rotated about its center, which a strategy that
     *  honors it reserves the rotated box for. See `NodeHints`. */
    turn?: number;
    /** Per-axis request to be sized by measured content. See `NodeHints`. */
    sizing?: { w?: 'content'; h?: 'content' };
  };
  /**
   * Optional measured content extent. The core does not measure. A host may
   * collect it when `hints.sizing` requests content sizing, and a caller can
   * supply a measurement directly without that hint. Strategies fall back
   * when no measurement has been supplied.
   */
  natural?: Size;
  /**
   * The node's whole `membership.placement` bag, projected by
   * `nodeToLayoutItem`: the reserved keys below, typed, plus any custom key a
   * strategy reads (`pinned`, `x`, `floating`, your own).
   * `size` is the public "fixed-px pane" API: set it via `store.patchPlacement`
   * to fix a pane's main-axis extent. A strip gutter drag writes the
   * adjusted pixel size or updates `share` for proportional panes. Either
   * `Size` dimension is optional.
   *
   * `span` is grid's cell-count analog of `size` — `cols`/`rows` are counts,
   * not pixels. Only `gridStrategy` reads it.
   *
   * `share` is a fraction of the main-axis extent the pixel-sized panes leave,
   * so it keeps its proportion when the container resizes. `stripStrategy`
   * reads it; `size` on the main axis outranks it. Per axis, like `size`, so
   * a pane moved to a strip on the other axis does not read its width share
   * as a height; a bare number applies to whichever axis reads it.
   *
   * `minMain` sets a minimum along the containing strip’s main axis. It follows
   * the slot and combines with the pane’s intrinsic minimum.
   *
   * `fill` marks the strip pane that takes whatever the others leave, over any
   * `size` or `share` it also carries. A seam beside it resizes the other pane
   * and never writes a size to this one, so the row keeps filling at every width.
   *
   * `cell` is the zero-based grid cell an item's top-left corner sits in,
   * instead of wherever the flow puts it. Only `gridStrategy` reads it.
   */
  placement?: LayoutPlacement;
  /**
   * The node's own `node.meta`, projected by `nodeToLayoutItem` when it has any.
   * No built-in strategy reads it; a custom one can lay out by what a node is
   * rather than by how it sits in this parent, which is `placement`.
   */
  meta?: Record<string, unknown>;
  /** The node's `lock`, projected by `nodeToLayoutItem` when any axis is set.
   *  `stripStrategy` reads `hide` to keep a pane out of an `overshoot: 'hide'` bury. */
  lock?: LockSet;
  /**
   * Set when this item is an empty container the store's `collapsePolicy`
   * chose an extent for. Strip uses exactly `extent` on its main axis.
   * Grid resolves the extent through shared tracks. A fully collapsed track
   * uses the largest collapsed contribution, so an item can draw larger
   * than its requested extent. Collapse leaves placement and size hints
   * intact. Other built-in strategies ignore it, as they ignore `turn`.
   */
  collapse?: { extent: number };
}

/**
 * Selector projection built by `nodeToLayoutNode` and `getLayoutNodes`.
 * Strategy layout and dispatch receive {@link LayoutItem}. Here `placement`
 * carries membership properties and `meta` carries intrinsic node metadata.
 */
export interface LayoutNode {
  id: string;
  /** Free-form label echoed from `node.kind` (optional). */
  kind?: string;
  hints: NodeHints;
  meta: Record<string, unknown>;
  placement: Record<string, unknown>;
  isContainer: boolean;
  activity: Record<string, unknown>;
}

/** A strategy whose state and affordance metadata are managed by its host. */
// biome-ignore lint/suspicious/noExplicitAny: the host pairs each strategy with its own state and affordance metadata.
export type AnyLayoutStrategy<TState = any> = LayoutStrategy<TState, string, any>;

// An unseeded strategy must read undefined, but may create state when it writes.
type UnseededInputs<Hooks> = {
  [K in keyof Hooks]: NonNullable<Hooks[K]> extends (...args: infer Args) => unknown
    ? (...args: Args) => unknown
    : Hooks[K];
};

/** A registered strategy must seed its state or accept undefined in every state hook. */
export type StrategyRegistryEntry =
  | (AnyLayoutStrategy & {
      initialState: NonNullable<AnyLayoutStrategy['initialState']>;
    })
  | (AnyLayoutStrategy &
      UnseededInputs<Omit<LayoutStrategyHooks<undefined, string, never>, 'float'>> & {
        float?: UnseededInputs<FloatHook<undefined>>;
      });

/** Strategies by `container.strategyId`, available to headless and React hosts. */
export type StrategyRegistry = ReadonlyMap<string, StrategyRegistryEntry>;

/**
 * The affordance kinds the shipped React layer knows how to render and drive.
 * `Affordance.kind` widens to `string`, so a strategy may emit its own kind
 * and supply a renderer for it.
 */
export type BuiltinAffordanceKind =
  'drag-x' | 'drag-y' | 'drag-xy' | 'resize-x' | 'resize-y' | 'resize-xy' | 'click';

/**
 * Who a seam buries, destroying or hiding them, when the gesture is pushed past each end of its range.
 * A strategy that omits this emits a seam that clamps and nothing more.
 *
 * `atMax` is the node destroyed by pushing toward `bounds.valueMax` (the
 * neighbor's floor breaks); `atMin` the one destroyed pushing the other way
 * (the dragged pane's own floor breaks). Either may be absent.
 */
export interface AffordanceBury {
  atMin?: NodeId | string;
  atMax?: NodeId | string;
  /** A fixed extent can still accept a push against its floor. */
  pushAtFixedExtent?: true;
  /** Main-axis pixels past the clamp before the gesture arms. */
  threshold: number;
  /**
   * What releasing the armed gesture does to the victim. `'destroy'`, the
   * default, unregisters it; `'hide'` hides it, restoring the row's sizes to
   * where the gesture found them so `showNode` brings the pane back as it was.
   * See `commitBury`.
   */
  action?: 'destroy' | 'hide';
}

/**
 * The hidden node a handle brings back. A strategy emits one over the slot a
 * hidden child would take; dragging it the way the pane opens arms the gesture,
 * and releasing there shows the pane. The host reads it through `trackReveal`.
 */
export interface AffordanceReveal {
  id: NodeId | string;
  /** Main-axis pixels of travel before the gesture arms. */
  threshold: number;
  /** Which way the pane opens: 1 toward the end of the main axis, -1 toward
   *  its start. Travel the other way counts for nothing. */
  direction: 1 | -1;
}

/**
 * A hidden child of the container being laid out. Hidden children are never
 * among `items`; a strategy reads this list only to offer a way back to them.
 */
export interface HiddenItem {
  id: string;
  /** How many of `items` precede it in the container's child order. */
  before: number;
  placement?: LayoutPlacement;
}

/**
 * Where a sticky placement sticks, per axis, once scrolling would carry it
 * beyond the visible edge. See `LayoutResult.sticky`.
 */
export interface StickyInset {
  x?: number;
  y?: number;
  /** Hold against the right edge instead of the left. */
  trailingX?: boolean;
  /** Hold against the bottom edge instead of the top. */
  trailingY?: boolean;
}

/**
 * An interactive region a strategy emits alongside its placements — a resize
 * edge, a gutter between panes, a click target. The strategy describes it in
 * layout coordinates and the host renders and binds it, which is what keeps
 * the core free of the DOM: `bounds` carries `orientation` / `valueNow` and an
 * adapter maps those onto `aria-*`.
 */
interface AffordanceBase<TMeta> {
  id: string;
  kind: BuiltinAffordanceKind | string;
  rect: Rect;
  /** @internal Draw this seam at its own depth even when one pane supplies its size. */
  sharedPaint?: true;
  /** @internal CSS paint layer after a preset expands strategy depth ties. */
  paintDepth?: number;
  /** @internal Position within a band partitioned among coincident resize handles. */
  seamSlice?: { index: number; count: number };
  /** @internal Displayed edge when different from the edge encoded in a resize id. */
  hitEdge?: string;
  /** Visual pieces of one control share a single keyboard tab stop. */
  keyboardGroup?: string;
  cursor?: string;
  /**
   * What the gesture does, as a verb: `'move'`, `'minimize'`. A host composes it
   * with the names of the panes it acts on into an accessible name. Absent reads
   * as `'resize'`, which is what every seam does.
   */
  label?: string;
  /** Stable click action identity. This value is never displayed. */
  action?: string;
  /**
   * A whole accessible name, used as is instead of composing `label` with the
   * panes' names: for a seam whose subject is not the panes it moves, like a
   * grid track holding a column of cells.
   */
  name?: string;
  /** A click target representing the page currently displayed. */
  current?: 'page';
  meta?: TMeta;
  /**
   * The child associated with this affordance, when it has one. For a paired
   * strip seam this identifies the leading child. Desktop controls identify
   * their target pane. Use `affects` to identify the panes affected by a drag.
   */
  childId?: NodeId | string;
  /**
   * Every pane the gesture can resize. Omit panes that only change position.
   * A `lock.resize` on any listed pane disables the affordance.
   */
  affects?: (NodeId | string)[];
  /**
   * Panes that identify an ongoing resize when its current effects can change.
   * If omitted, the pointer adapter uses the affected panes.
   */
  resizeParticipants?: (NodeId | string)[];
  /**
   * Present on a seam that belongs to a sticky placement, so it moves with the
   * pane. Same meaning as `LayoutResult.sticky`.
   */
  sticky?: StickyInset;
  /** Present on a handle that shows a hidden node rather than resizing one. */
  reveal?: AffordanceReveal;
}

interface RangedAffordance {
  /**
   * The extent a ranged affordance adjusts, and the range it can actually reach.
   *
   * Emitted by the strategy because only the strategy knows the *effective*
   * bounds: a child's own `maxSize` is not the ceiling when siblings' minimums
   * already claim the remaining extent. A host re-deriving this would be
   * recomputing what the layout pass just computed, and would advertise a
   * maximum the drag refuses to reach.
   *
   * Named for what it is rather than for the DOM: a DOM adapter maps these
   * onto `aria-valuenow` / `aria-valuemin` / `aria-valuemax` /
   * `aria-orientation`, and a non-DOM host reads them directly.
   *
   * `valueMin` is never above `valueNow`, so the range always contains the
   * current value — a pane deliberately sized under its own `minSize` (a
   * collapsed palette) reports its own extent as the floor rather than an
   * unreachable one.
   */
  bounds: {
    orientation: 'horizontal' | 'vertical';
    valueNow: number;
    valueMin: number;
    valueMax: number;
    /** Set by the code that performed the clamp, not derived by comparing
     *  `valueNow` to the bounds — float equality is not a reliable test. */
    atMin: boolean;
    atMax: boolean;
    /**
     * How far one keyboard press should move this affordance, in the same
     * units as `valueNow`. Absent means the host picks (`<Container>` uses
     * `affordanceKeyStep`). A strategy whose units are not pixels sets it, so
     * one press is one meaningful increment rather than 8 of something.
     */
    step?: number;
    /** Layout pixels per increment when snapping a pointer drag relative to its press. */
    pointerStep?: number;
  };
  /**
   * On a ranged affordance, present when overshooting this affordance buries a node: destroys or hides
   * it. The host reads it through `trackBury`; absent means the seam only ever
   * resizes.
   */
  bury?: AffordanceBury;
  /** Pointer travel to each bury limit in the rendered layout's pixels. */
  buryTravel?: { min: number; max: number };
  travel?: never;
}

interface UnrangedAffordance {
  bounds?: never;
  bury?: never;
  buryTravel?: never;
  /**
   * Present on an affordance that moves freely, with no range to report: the
   * axes it moves on. `bounds` is one extent between two limits, which a
   * position on two axes is not. A host with a keyboard sends one `drag` of
   * `step` layout pixels per arrow key on a set axis, or picks the step itself.
   */
  travel?: { x?: boolean; y?: boolean; step?: number };
}

/** A handle with either a resize range or optional free-travel axes. */
export type Affordance<TMeta = unknown> = AffordanceBase<TMeta> &
  (RangedAffordance | UnrangedAffordance);

/**
 * A live drop preview passed to `LayoutStrategy.layout()`. For an insert or
 * reorder, the host supplies the prospective row, with `insertId` already in
 * its destination slot. Lay out `items` as given and use `insertId` to recognize
 * the dragged pane and mark `result.isPreview`. Direct callers must first
 * splice the incoming or reordered pane into `items`.
 *
 * The cursor is container-relative. Callers can choose an insertion seam with
 * `insertionIndexByMidpoint` or `resolveDropIntent`. For a split, supply the
 * replacement group in the prospective row or use a `HostPreview`.
 */
export interface LayoutPreview {
  insertId: string;
  /** The seam to insert at. A cell drop ignores it. */
  insertIndex?: number;
  /** Full child order, when preserving pinned slots rearranges other children. */
  insertOrder?: readonly string[];
  /**
   * Fallback data for a direct call that left the incoming pane out of `items`.
   * Grid, page, floating, and desktop can use it. Custom strategies can rely
   * on the prospective row instead.
   */
  insertItem?: LayoutItem;
  /** False for an arrival from elsewhere, even though it is already in the prospective row. */
  reorder: boolean;
  cursor: LayoutPoint;
  /**
   * Cell targeted by a cell drop (`drop.cell`).
   * A pane arriving from another parent joins the end of `childOrder` whatever
   * `insertIndex` says, unless the cell carries `flowBefore`, which sets its position.
   */
  cell?: LayoutDropCell;
  /** @internal The source's previous cell for a rejected local cell preview. */
  originalCell?: LayoutCell | null;
  /** @internal The row already holds an admitted drop and needs no further admission. */
  landed?: true;
  /** @internal The hover's trial of the drop, for a host on the destination side. */
  outcome?: PreviewOutcome;
}

/**
 * A request to try a registered pane's drop for a host preview.
 * The host reads the pane from the store and settles child order in the trial.
 */
export interface HostPreview
  extends Pick<LayoutPreview, 'insertId' | 'cursor' | 'insertIndex' | 'cell' | 'outcome'> {
  /** Replace the target slot through a trial split. Supply the prospective
   *  group's strategy config to match the committed drop. Ignores cell and insertIndex. */
  split?: {
    ontoId: string;
    /** @internal The reserved wrapper ID when previewing an engaged drag. */
    wrapperId?: string;
    edge: 'start' | 'end';
    axis: 'x' | 'y';
    config?: Record<string, unknown>;
  };
  insertItem?: never;
  insertOrder?: never;
  reorder?: never;
  originalCell?: never;
}

/**
 * Excess extent in layout pixels beyond each edge of the viewport.
 * `w` and `h` extend past the right and bottom edges. `left` and `top`
 * extend past the origin and can be omitted when zero.
 */
export interface Overflow {
  w: number;
  h: number;
  left?: number;
  top?: number;
}

/**
 * What a strategy returns: where each child goes, what the user can grab, and
 * what didn't fit. An item absent from `placements` is not rendered, so a
 * strategy that drops an item should also report it in `unplaced`.
 */
/**
 * The four numeric channel keys that encode a rectangle in layout space.
 * Every rectangle needs four distinct keys that no other rectangle reuses.
 */
export interface RectChannelKeys {
  x: string;
  y: string;
  w: string;
  h: string;
  /** An enclosing rectangle’s x channel key, or `{ pane: true }` for the associated placement. */
  enclosing?:
    | string
    | {
        readonly pane: true;
        /** Placement ids for children whose own placement is withheld. */
        readonly owners?: ReadonlyMap<string, string>;
      };
}

export interface LayoutResult<TId extends string = string, TMeta = unknown> {
  placements: Map<TId, PlacedRect>;
  affordances: Affordance<TMeta>[];
  /**
   * Items the strategy chose not to place (e.g. grid overflow when capacity
   * is capped). Consumers may render these in an overflow tray or hide them.
   */
  unplaced?: TId[];
  /** @internal Children deliberately withheld by the active view. */
  withheld?: ReadonlySet<TId>;
  /** @internal Children admitted to the innermost pager’s shown page. */
  pageMembers?: ReadonlySet<TId>;
  /** @internal The resolved grid traversal and each pane's starting track. */
  gridFlow?: {
    preferred: 'x' | 'y';
    tracks: number;
    gap: number;
    /** Laid-out gutters, including space distributed between tracks. */
    gapX?: number;
    gapY?: number;
    cells: ReadonlyMap<TId, { col: number; row: number }>;
  };
  /** Wrapping widths for offscreen measurement of withheld children, in layout pixels. */
  unplacedMeasureWidths?: ReadonlyMap<TId, number>;
  /**
   * How far the placed content exceeds the container, per axis; absent when it
   * fits. A strategy sets this instead of shrinking children past what their
   * constraints allow, so a host can scroll, clip, or resize deliberately
   * rather than discovering the crush visually.
   *
   * Distinct from `unplaced`, which is capacity by *count*. A row can overflow
   * with everything placed.
   */
  overflow?: Overflow;
  /**
   * Numeric values carried to the host, such as opacity, rotation and
   * level of detail. Rectangles declared in `channelRects` follow desktop
   * mirroring and the built-in tilt and swell passes. Custom moving passes
   * must map these rectangles, following any declared enclosing frame.
   */
  channels?: Map<TId, Record<string, number>>;
  /**
   * Rectangle channel definitions shared by the entries in `channels`.
   * Coordinate keys must be distinct from every key emitted by a composed pass.
   */
  channelRects?: readonly RectChannelKeys[];
  /**
   * Placements that stay in view while the container scrolls, like Firefox's
   * pinned tabs. `placements` stay unscrolled, as always; a host shows a
   * listed rect at `stuckRect(rect, inset, visible)`. The strategy never sees
   * the scroll offset, so scrolling still does not re-run it.
   */
  sticky?: Map<TId, StickyInset>;
  /**
   * True when this result was produced in response to a `preview` input and
   * the strategy honored it. `<Container>` uses this to know whether to
   * suppress the source's real chrome (it's rendered as the ghost instead).
   */
  isPreview?: boolean;
}

/**
 * A gesture on an affordance, fed back to the strategy through `reduce` and
 * `dispatchAffordance`. Coordinates are container-relative and deltas are
 * per move: each event carries the distance since the previous one, not since
 * the gesture's start.
 */
export interface LayoutEvent {
  affordanceId: string;
  /** An arrow key reaches a strategy as a synthesized `'drag'`, so it goes
   *  through the same write-path clamp as a pointer drag. */
  kind: 'drag' | 'click';
  /**
   * `point` is the pointer in container-relative coordinates, present only on
   * a pointer drag. A strategy whose extents are continuous can work from
   * `dx`/`dy` alone; one whose extents are quantized cannot — a few pixels
   * rounds to no change every time, so the drag never accumulates. Those read
   * `point` and resolve against it, which is also self-correcting rather than
   * drift-prone. So does one that stops at a bound, or whose writes a host may
   * refuse: `point` less `grabOffset` is where the drag wants the affordance's
   * center, however many moves did not land.
   */
  payload: {
    dx?: number;
    dy?: number;
    point?: LayoutPoint;
    /** Initial pointer and the fixed snap interval captured with the pressed affordance. */
    press?: {
      point: LayoutPoint;
      snap?: {
        value: number;
        pixels: number;
        /** @internal The bounds as they were at press time, in the gesture frame. */
        bounds?: Pick<NonNullable<Affordance['bounds']>, 'orientation' | 'valueMin' | 'valueMax'>;
      };
    };
    /** Pointer before translating it to a displaced sticky affordance’s track. */
    rawPoint?: LayoutPoint;
    /** Offset from the affordance's center at the initial grab. */
    grabOffset?: LayoutPoint;
    /** Press point minus the pane-edge anchor for desktop resize handles. */
    edgeGrabOffset?: LayoutPoint;
    /** Pointer position as a fraction of the dragged child's initial rect. */
    grabRatio?: { x: number; y: number };
    /** Vertical fraction of the handle at press time, for a handle that moves its pane. */
    handleGrabRatioY?: number;
  };
  /** Pointer supplied to the last layout, when pointer-driven layout is enabled. */
  layoutPointer?: LayoutPoint;
  /** Visible viewport in layout coordinates at the time of a drag. */
  layoutViewport?: VisibleRect;
}

/**
 * A request sent to a strategy by its host rather than by an affordance
 * gesture. `type` names it; the other keys are the strategy's to define.
 */
export interface StrategyCommand {
  type: string;
  [key: string]: unknown;
}

/**
 * The layout contract: a pure function from `{ items, container, state,
 * options }` to a `LayoutResult`, plus optional hooks for gesture handling,
 * drop acceptance and keyboard navigation. Everything beyond `name` and
 * `layout` is optional, and a strategy is free to ignore inputs it doesn't
 * understand.
 *
 * Implementations must not read or write the DOM, measure anything, or mutate
 * their inputs — measurement arrives as `LayoutItem.natural`, filled in by an
 * adapter. Register one with `StrategyRegistryProvider` and name it from
 * `container.strategyId`.
 *
 * `initialState` is required when `TState` excludes `undefined`: without it the
 * first layout would be handed `undefined` in its place.
 */
export type LayoutStrategy<
  TState = void,
  TId extends string = string,
  TMeta = unknown,
> = LayoutStrategyHooks<TState, TId, TMeta> & SeedsState<TState>;

/** State writers for stateless strategies return undefined. */
export type StateResult<TState> = TState & (TState extends void ? undefined : unknown);

/** The required seed of a strategy whose state cannot be `undefined`. `never`
 *  has no value to seed with, so it asks for none. */
export type SeedsState<TState> = [TState] extends [never]
  ? unknown
  : [undefined] extends [TState]
    ? unknown
    : { initialState(items: LayoutItem[], options?: Record<string, unknown>): StateResult<TState> };

/**
 * What a strategy does with the children it tiles, which is how the library
 * recognizes one whatever id or name it is registered under:
 *
 * - `'row'`: side by side along the config's `axis` (`'x'` by default), as
 *   `stripStrategy` does. A split along that axis adds to the row, and the
 *   config keys `zoom` and `maxItems` mean what they mean to a strip.
 * - `'stack'`: one child at a time, named by the config's `activeId`, as
 *   `stackStrategy` does.
 * - `'grid'`: in cells, as `gridStrategy` does.
 *
 * Leave it off when none of these describes the strategy. A built-in wrapper
 * has the arrangement of the strategy inside it.
 */
export type Arrangement = 'row' | 'stack' | 'grid';

/** What {@link LayoutStrategyHooks.limits} answers. An axis left out is not limited. */
export interface LayoutLimits {
  min?: Partial<Size>;
  max?: Partial<Size>;
}

/** The row as laid out before a child leaves its slot. */
export interface DepartureLayout {
  /** The visible part of the layout before the child leaves, when measured. */
  layoutViewport?: VisibleRect;
  items: LayoutItem[];
  container: Size;
  options: Record<string, unknown>;
  pointer?: LayoutPoint;
  hidden?: HiddenItem[];
}

/** {@link LayoutStrategy}'s members, with `initialState` optional whatever the state. */
export interface LayoutStrategyHooks<TState = void, TId extends string = string, TMeta = unknown> {
  name: string;
  /** Stable signature of behavior captured by the factory. Held presses compare it when both strategies provide one. */
  pressSignature?: string;
  /** How this strategy arranges the children it tiles. See {@link Arrangement}. */
  arranges?: Arrangement;
  /**
   * The config keys this strategy understands. Declaring it turns a typo in
   * `container.config` — an unknown key, a misspelled enum value, a string
   * where a number belongs — into a `layout` trace instead of a silent
   * fallback to the default. Optional; a strategy without one is not checked.
   */
  configSpec?: ConfigSpec;
  /**
   * Config keys that conflict with each other, which `configSpec` cannot
   * express because each key is individually valid. Reported through the same
   * `layout` trace as a typo — the failure otherwise is silent, and looks like
   * the strategy ignoring a setting for no reason.
   */
  configConflicts?: readonly ConfigConflict[];
  /**
   * Seed an uninitialized container. Without this hook, the host passes
   * `undefined` until state is persisted, so {@link LayoutStrategy} requires it
   * when `TState` excludes `undefined`.
   * `options` is the container's strategy config.
   */
  initialState?: (items: LayoutItem[], options?: Record<string, unknown>) => StateResult<TState>;
  /** Which children can receive focus in the current layout. Return
   *  undefined when visibility requires a layout run. This query is pure. */
  shownChildren?: (input: {
    items: LayoutItem[];
    state: TState;
    options: Record<string, unknown>;
    container?: Size;
    /** The pointer used by the matching full layout, if any. */
    pointer?: LayoutPoint;
    /** The hidden children the matching full layout is given, if any. */
    hidden?: HiddenItem[];
  }) => readonly TId[] | undefined;
  /**
   * The least and most this container can measure with its children inside their
   * own limits, spacing included. Its parent lays it out with that, along with
   * the container's own `hints.minSize` and `hints.maxSize`, so a seam outside
   * stops where the panes inside would stop fitting. A nested container arrives
   * in `items` with its limits already worked out. Leave the hook off, or an axis
   * out, when the children set no limit. This query is pure.
   */
  limits?: (input: {
    items: LayoutItem[];
    options: Record<string, unknown>;
  }) => LayoutLimits | undefined;
  layout: (input: {
    items: LayoutItem[];
    container: Size;
    /** Persisted or seeded state. The host passes `undefined` before the first
     * write if the strategy has no `initialState` hook. */
    state: TState;
    options: Record<string, unknown>;
    /**
     * For inserts and reorders, `items` already contains `preview.insertId`
     * in its prospective slot. Lay out the supplied row and use the ID to
     * recognize the preview pane. Direct callers must prepare the row first.
     * For hosted splits, the parent's items hold the new group in the target
     * slot. The group receives the dragged pane among its items with an ordinary
     * landed preview. Direct callers supply the already-prepared group in the target slot.
     * Set `result.isPreview = true` when the preview is honored.
     */
    preview?: LayoutPreview;
    /**
     * Where the pointer is, container-relative, while it is over the
     * container. Transient: never persisted, never written to the store, and
     * absent as soon as the pointer leaves. A strategy that ignores it still
     * works — the host degrades to the static layout, which is also what a
     * keyboard-only session sees.
     *
     * It is not container state, because state is snapshotted and a hover
     * position in a saved workspace is junk; and it is not declared config,
     * because config is diffed against what the last render declared, so a
     * value that moved with the pointer would rewrite `container.config` at
     * pointer rate.
     */
    pointer?: LayoutPoint;
    /** The container's hidden children, in child order; absent when it has
     *  none. A strategy that ignores it lays out exactly as before. */
    hidden?: HiddenItem[];
  }) => LayoutResult<TId, TMeta>;
  reduce?: (
    state: TState,
    event: LayoutEvent,
    context: {
      container: Size;
      options: Record<string, unknown>;
      items: LayoutItem[];
      hidden?: HiddenItem[];
      /** The currently rendered affordance, when dispatched through a host. */
      affordance?: Affordance<TMeta>;
    },
  ) => StateResult<TState>;
  /**
   * Handle an affordance and return any per-child placement patches it
   * proposes. `ContainerHost` computes the next state with `reduce`, commits
   * it with any uncontrolled patches, then notifies controlled owners.
   */
  dispatchAffordance?: (ctx: {
    event: LayoutEvent;
    affordance: Affordance<TMeta>;
    store: Omit<Store, 'patchPlacement' | 'setPlacement'>;
    parentId: NodeId;
    container: Size;
    options: Record<string, unknown>;
    items: LayoutItem[];
    /** Hidden children in their layout slots. */
    hidden?: HiddenItem[];
    /** The strategy state in the dispatching wrapper's own frame. */
    state?: TState | undefined;
  }) => readonly PlacementProposal[] | void;
  /**
   * Answers a host command — a request with no affordance behind it, such as a
   * keyboard shortcut. Sent through `ContainerHost.command`; the state it
   * returns is stored. Return `state` itself for a command it does not know.
   */
  command?: (
    state: TState,
    cmd: StrategyCommand,
    context: {
      container: Size;
      options: Record<string, unknown>;
      items: LayoutItem[];
      pointer?: LayoutPoint | undefined;
      hidden?: HiddenItem[];
    },
  ) => StateResult<TState>;
  /**
   * Called by `ContainerHost` when children arrive from another parent or
   * join the shown stack from another page of the same parent. Runs
   * synchronously at the end of the move while a host is attached, so its
   * writes join the move's undo step. Returns the next state.
   * A drag also runs it while trying a drop during hover; those writes are
   * taken back, so keep it free of effects outside the store.
   */
  land?: (ctx: {
    ids: NodeId[];
    /** An unsplit survivor that inherits its former group’s placement slot. */
    promotedId?: NodeId;
    state: TState;
    store: Store;
    parentId: NodeId;
    container: Size | null;
    options: Record<string, unknown>;
    items: LayoutItem[];
    pointer?: LayoutPoint | undefined;
    hidden?: HiddenItem[];
  }) => StateResult<TState>;
  /** Drop persisted state belonging to a child that left structurally. Runs
   * synchronously while a host is attached, with persisted state and outside
   * flow mode. Seeded state does not trigger this hook. Visibility changes
   * keep the child's state. */
  depart?: (id: ItemId, state: TState, context?: DepartureLayout) => StateResult<TState>;
  /**
   * Child `from` is being replaced by `to` in the same slot, as a split, a
   * stack, or an unsplit does. Return what this strategy keeps with every
   * mention of `from` renamed: its next state, a config patch, and a placement patch
   * for the incoming child. A placement patch carries the slot without geometry.
   * Omit a field when nothing there changes: a `state` present but undefined
   * resets it, and `initialState` seeds the next layout. `items` is the row before the
   * replacement, with `from` in its slot even while it is hidden. Pure. A strategy that keeps child
   * ids in its state, config, or placement needs this; without it they go stale. The store carries
   * the pin separately from the returned placement patch.
   */
  renameChild?: (input: {
    from: ItemId;
    to: ItemId;
    /** Whether a saved ID still belongs to this container, including hidden children. */
    hasChild?: (id: ItemId) => boolean;
    items: LayoutItem[];
    /** Which of the children are hidden, as `layout` receives them. `from` is still among `items`
     *  when it is one of them, and each `before` counts it there. */
    hidden?: HiddenItem[];
    state: TState;
    options: Record<string, unknown>;
  }) => {
    state?: StateResult<TState> | undefined;
    options?: Record<string, unknown>;
    placement?: StrategyPlacementPatch;
  };
  /**
   * Optional hook used by DnD to reject drops the strategy can't lay out.
   * Receives the prospective post-drop items list. Return false to reject.
   * Strategies that don't implement it are treated as accept-all. `context`
   * carries the container's persisted or initial state and the child being dropped.
   * At the destination, `reorder` is true when the child already belongs here.
   * For a hovered ancestor it means the prospective child count does not grow.
   * A drop into a nested container may have `reorder: true` with no `sourceId` in `items`.
   */
  canAccept?: (
    items: LayoutItem[],
    options: Record<string, unknown>,
    context?: { state?: TState | undefined; sourceId?: ItemId; reorder?: boolean },
  ) => boolean;
  /**
   * Optional override for directional keyboard navigation within this
   * container. Return an item id to win, `undefined` to fall through to
   * geometric resolution, or `null` to declare the direction dead here.
   *
   * A winning id must name a focusable, visible node. An id that doesn't, and
   * a call that throws, are traced and answered by geometry instead.
   */
  navigate?: (input: {
    items: LayoutItem[];
    /** Hidden children in the same slots as the layout. */
    hidden?: HiddenItem[];
    from: ItemId;
    direction: 'left' | 'right' | 'up' | 'down';
    options: Record<string, unknown>;
    /** The viewport, when the navigating host has measured it. */
    container?: Size;
    /** The container's stored layout state, when available. */
    state?: TState | undefined;
    /** The layout pointer in the container's frame, when tracked. */
    pointer?: LayoutPoint;
  }) => TId | null | undefined;
  /**
   * The grid cell under `point`, in the container's layout pixels, for a
   * `drop.cell` placement. The dragged child (`sourceId`) does not occupy
   * any cells during the check. Returns undefined at an invalid drop point.
   */
  /** Return null when this source uses ordinary insertion, or undefined when it has no valid cell. */
  cellAt?: (input: {
    items: LayoutItem[];
    container: Size;
    options: Record<string, unknown>;
    point: LayoutPoint;
    /** The hover point used to draw the layout, when pointer tracking is active. */
    pointer?: LayoutPoint;
    sourceId?: string;
    /** Hidden children in the same slots as the layout and its preview. */
    hidden?: HiddenItem[];
    /** Layout data when the dragged child currently belongs to another container. */
    insertItem?: LayoutItem;
    /** The container's persisted state, or its strategy's initial state. */
    state?: TState | undefined;
  }) => LayoutDropCell | null | undefined;
  /**
   * Present on a strategy that places children free of any tiling — floating,
   * desktop. A stack's `tear: 'float'` looks for it on an ancestor, and
   * `floatNode` / `dockNode` call it.
   */
  float?: FloatHook<TState>;
}

/**
 * How a strategy that floats children takes one at a point.
 *
 * @group Layout
 */
export interface FloatHook<TState = unknown> {
  /** The placement keys `place` writes. Docking clears float-owned keys.
   *  For `size`, docking gives back the prior placement size if the float
   *  still owns the temporary size. A size owned by the pane is preserved. */
  keys: readonly string[];
  /** Whether this child is in the floating layer. Omitted when all children float. */
  floats?: (item: LayoutItem, options: Record<string, unknown>) => boolean;
  /** Whether a raise may persist this child's implicit position through `place`. */
  hasImplicitPosition?: (item: LayoutItem, options: Record<string, unknown>) => boolean;
  /** What to write so child `id` floats with its top-left corner at `at`,
   *  container-relative: placement keys, and the container's next state for a
   *  strategy that keeps positions there. Pure. */
  place: (input: {
    id: string;
    at: LayoutPoint;
    /** Destination layout pointer in the same frame as `at`. */
    pointer?: LayoutPoint;
    /** Preferred extent supplied by a sized tear, available to deformation wrappers. */
    size?: Size;
    state: TState;
    options: Record<string, unknown>;
    container?: Size;
    items?: LayoutItem[];
    /** The floating child itself, when it already belongs to this container. */
    incumbent?: LayoutItem;
    /** A transferring child, whose sizing is available before it joins this container. */
    incoming?: LayoutItem;
  }) => { placement: StrategyPlacementPatch; state?: StateResult<TState> };
  /** The container's next state when child `id` stops floating there. Used for in-place
   *  docks and when the source strategy's hosted `depart` did not handle the move. Pure. */
  release?: (input: { id: string; state: TState }) => StateResult<TState>;
}
