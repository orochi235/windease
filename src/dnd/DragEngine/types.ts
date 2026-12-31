import type { CollapseDrag } from '../../collapse.js';
import type { AnyLayoutStrategy, LayoutItem, Size } from '../../layout-types.js';
import type { NodeId } from '../../node.js';
import type { LayoutPoint, ScreenPoint, ScreenRectInput } from '../../space.js';
import type { Store } from '../../store/index.js';
import type { AxisScale } from '../../view.js';
import type { ChildOrderCommit } from '../controlledOrder.js';
import type { DropIntent, SplitPreviewMode } from '../dropIntent.js';
import type { EdgeScrollOptions } from '../edgeScroll.js';
import type { DropTrials } from './accept/outcomes.js';

/** Looks up a strategy by id. The engine uses it to consult
 *  `strategy.canAccept` on the prospective post-drop child list. */
export type StrategyLookup = (id: string) => AnyLayoutStrategy | undefined;

/**
 * Why a drag ended without a drop: the target refused it, the cursor left every
 * target, the user pressed Escape, or the target went away mid-drag.
 */
export type DragCancelReason = 'rejected' | 'outside' | 'escape' | 'unregistered';

/** The engine's public view of a drag in progress: what is moving, what is
 *  under the cursor, and whether that target would take it. */
export interface DragState {
  draggingId: NodeId;
  /** Latest cursor position. Always
   *  present during a drag, even when the cursor is outside every registered
   *  drop target. Used by `<DragProvider>` to position the ghost overlay. */
  cursor: ScreenPoint;
  hover: {
    targetId: NodeId;
    accepted: boolean;
    /** 0-based prospective insertion index, counted among the target's
     *  lifecycle-visible children with the dragged node left out, including
     *  children a strategy withholds. The drop translates it to a `childOrder`
     *  position, past any hidden or never-shown children. A target with no
     *  positional resolver can still report a seam when pins move its implicit
     *  append. Drops with no insertion seam (e.g. splits) leave this undefined. */
    insertIndex?: number;
    /** Full child order when held pins reroute siblings around the insertion. */
    insertOrder?: readonly NodeId[];
    /** What kind of drop this is, for a target that resolves one. Absent for a
     *  target registering only `getInsertionIndex`. */
    intent?: DropIntent;
    /** The drop tears a tab out of a stack with `tear: 'float'` and floats it
     *  in this target, the stack's nearest floating ancestor. A tear carries
     *  no `intent` or `insertIndex`: the child lands at the cursor. */
    tear?: true;
  } | null;
}

export type AcceptItem = LayoutItem & { id: NodeId };

type ReadonlyPolicyData<T> = T extends string | number | boolean | bigint | symbol
  ? T
  : T extends object
    ? { readonly [Key in keyof T]: ReadonlyPolicyData<T[Key]> }
    : T;

/** What a drop target's `acceptPolicy` is asked about: the target's children
 *  as the drop leaves them, the list `strategy.canAccept` sees, plus who is
 *  being dropped. A stack or split drop that wraps the onto-child shows the new
 *  wrapper in its slot, with its own id, hints, and placement. */
export interface AcceptContext {
  readonly items: readonly ReadonlyPolicyData<AcceptItem>[];
  readonly options: Readonly<Record<string, unknown>>;
  readonly sourceId: NodeId;
}

/**
 * Overrides `strategy.canAccept` for one drop target. `true` accepts even
 * where the strategy would refuse, `false` refuses, `undefined` defers to it.
 * One that throws is traced and read as `undefined`.
 *
 * Hover reuses the answer until the planned drop or its inputs change, however
 * many frames the pointer rests.
 * Release checks again. Updating the drop-target registration also refreshes
 * a policy whose answer depends on external application state.
 */
export type AcceptPolicy = (ctx: AcceptContext) => boolean | undefined;

/** @internal An edge pair that cuts a target off along one axis, as drawn on screen. */
export interface TargetClip {
  readonly axis: 'x' | 'y';
  readonly start: number;
  readonly end: number;
  /** The pane whose movement carries the clipping box: the target itself, or one
   *  that holds it. None for a box no pane holds, such as the page. */
  readonly within: NodeId | undefined;
  readonly withinView?: DropTarget | undefined;
}

/**
 * A registered drop target, as data. The host supplies geometry; the engine
 * never measures. Keep `bounds`, `depth`, and the intent callbacks cheap: a host
 * that calls `DragEngine.sampleFrame` asks them on every frame of a drag, moving
 * pointer or not.
 */
export interface DropTarget {
  /** Whether this registration can supply geometry for the active pointer. */
  present?(): boolean;
  /** @internal Whether `bounds` could hold `point`, answered without clipping
   *  it. Every target is asked this, and only those that could are measured. */
  mayContain?(point: ScreenPoint): boolean;
  /** Where the target is on screen. Null while
   *  the target has no geometry — it is skipped. */
  bounds(): ScreenRectInput | null;
  /** @internal The pane slot carrying this registration’s bounds. Null means
   *  independent geometry. Undefined uses the target’s logical slot. */
  geometryCarrier?(): NodeId | null | undefined;
  /** @internal The individual registration of the requested container that holds this view. */
  containingView?(container: NodeId): DropTarget | undefined;
  /** The unclipped layout frame on screen. Defaults to bounds. */
  frame?(): ScreenRectInput | null;
  /** @internal What cuts `frame` down to `bounds`, for a target a preview has moved:
   *  each clip then applies where its own box belongs. Null for no geometry. */
  clips?(): readonly TargetClip[] | null;
  /** The strategy's content extent in unscaled layout pixels. Defaults to the frame extent. */
  layoutExtent?(): Size | null;
  /** Convert the cursor to a point in the target's scrolled layout content. */
  contentPoint?(point: ScreenPoint): LayoutPoint;
  /** Screen pixels per layout pixel, when the target is in a scaled view. */
  scale?(): AxisScale;
  /** Innermost-wins tiebreak between overlapping targets: the largest depth
   *  claims the hover. Absent counts as 0. */
  depth?(): number;
  /** Replaces `strategy.canAccept` for this target. `true` accepts even where
   *  the strategy would refuse, `false` refuses, `undefined` defers to it.
   *
   *  Checks run in order `lock.accept`, `config.accepts`, this, then
   *  `strategy.canAccept`. The first two only refuse, so `true` here cannot
   *  override them. */
  acceptPolicy?: AcceptPolicy;
  /** The seam under `point`, counted as `DragState.hover.insertIndex` is. */
  getInsertionIndex?(point: ScreenPoint): number | undefined;
  /** What kind of drop the cursor is asking for. Takes precedence over
   *  `getInsertionIndex`, which stays for targets that answer only "which
   *  seam". */
  getDropIntent?(point: ScreenPoint): DropIntent | undefined;
  /** This target resolves `split` intents, so an inner target that cedes can
   *  hand it the hover. */
  splits?: boolean;
  /** Whether this target offers an enclosing split its point. The target keeps
   *  the point if its effective resolver asks for an inner split. */
  cedes?(point: ScreenPoint): boolean;
  /** @internal Remove this handoff if another layer replaces its resolver. */
  cedesWithResolver?: boolean;
  /** @internal Undisplaced body sizes in this view. */
  drawnPlacements?: (() => ReadonlyMap<NodeId, Size> | undefined) | undefined;
  /** @internal Where this target draws its children against where they belong
   *  without a preview. */
  childPoints?: (() => ChildPoints) | undefined;
  /**
   * The scrolling box this target lives in, if it has one. The engine works
   * out the rate and calls `by`; the host does the scrolling, since what
   * scrolls is a DOM concern. Absent means the target never auto-scrolls.
   */
  scroll?: {
    bounds(): ScreenRectInput | null;
    /** @internal The pane whose movement carries the scrolling box, if any does.
     *  Defaults to the target. */
    within?(): NodeId | undefined;
    /** @internal The registration of the pane’s parent that holds the scroller. */
    withinView?(pane: NodeId): DropTarget | undefined;
    /** Return false when the scroller cannot move any farther. */
    by(dx: number, dy: number): boolean | void;
    /** Discard subpixel travel when the pointer leaves this scroller’s edge. */
    reset?(): void;
    options?: EdgeScrollOptions | undefined;
  };
}

/** @internal For a point over the container, the matching point over direct child
 *  `id` as it is drawn now. Undefined when only a preview draws the child. */
export type ChildPoints = (id: NodeId, point: ScreenPoint) => ScreenPoint | undefined;

/** Remove a target layer or replace its options without changing its precedence. */
export interface DropTargetRegistration<T> {
  (): void;
  update(target: T): void;
}

/** Coalesces hover samples. The DOM host schedules per animation frame; a
 *  headless caller can run them synchronously. */
export interface FrameScheduler {
  request(cb: () => void): number;
  cancel(handle: number): void;
}

/** Construction options for {@link DragEngine}. */
/** @internal Run a geometry sample within the host's current interaction scope. */
export const withDropScope = Symbol('withDropScope');

export interface DragEngineOptions {
  /** @internal */
  [withDropScope]?: <T>(point: ScreenPoint, sample: () => T) => T;
  /**
   * Supplied strategies for drop admission. Under a built-in id, a strategy
   * without a shownChildren, arranges, float or wrapper hook uses the built-in
   * drag semantics. Supply headless layouts through the store's strategies or
   * give them their own id.
   */
  getStrategy?: StrategyLookup;
  /** Last measured content extent from the source layout host, if available. */
  naturalSizeOf?: (parentId: NodeId, childId: NodeId) => Size | undefined;
  schedule?: FrameScheduler;
  /** Id for a container a stack drop creates, or `drop.wrap` puts a
   *  split-dropped pane in. Defaults to `stack-N`, skipping any id the store
   *  already holds. */
  makeStackId?: (taken?: NodeId) => NodeId;
  /** Container config for a stack a drop creates — `headerSize` above all,
   *  since the strip it reserves room for is the host's to draw and its height
   *  is the host's to know. */
  stackConfig?: Record<string, unknown>;
  /** Id for a container a split drop creates. Defaults to `split-N`, skipping
   *  any id the store already holds. */
  makeSplitId?: (taken?: NodeId) => NodeId;
  /** Container config for the strip a split drop creates, merged over its
   *  default `fill` and over the `reorder`, `touchScroll`, and `drop` it
   *  takes from the container it splits. The split intent always sets `axis`. */
  splitConfig?: Record<string, unknown>;
  /** Of overlapping targets at the same depth, the one drawn on top at
   *  `point`. Asked only on such a tie, so a host may hit-test its paint
   *  stack here. Undefined, or no answer, keeps registration order. */
  topmost?: (ids: readonly NodeId[], point: ScreenPoint) => NodeId | undefined;
}

export type Listener = (state: DragState | null) => unknown;

/** A hover before the accept check has answered: where the drop would land. */
export type DropCandidate = Omit<NonNullable<DragState['hover']>, 'accepted'> & {
  asked?: number;
  /** Explicit childOrder index for a keyboard transfer. */
  orderIndex?: number;
  cursor?: ScreenPoint;
};

/** What the engine's helpers read: the store, the strategy lookup, and the
 *  engine's two registries. The maps are the engine's own, shared live. */
export interface DropWorld {
  readonly rejectTraces: Set<string>;
  /** Which of several overlapping targets took the hover, traced as it changes. */
  readonly traceOver?: (message?: string) => void;
  /** Which target ceded the hover to an enclosing split, traced as it changes. */
  readonly traceCede?: (message?: string) => void;
  readonly store: Store;
  readonly getStrategy: StrategyLookup | undefined;
  /** The supplied lookup describes drawing as well as admission. */
  readonly suppliedStrategyDraws?: boolean;
  readonly naturalSizeOf?: DragEngineOptions['naturalSizeOf'];
  readonly dropTargets: ReadonlyMap<NodeId, DropTarget>;
  readonly orderControls: ReadonlyMap<NodeId, ChildOrderCommit>;
  hasStoreOrderControl?: () => boolean;
  readonly splitPreviewOf?: (id: NodeId) => SplitPreviewMode | undefined;
  readonly newStackConfig: Record<string, unknown> | undefined;
  /** Config a split drop gives the group it creates. */
  readonly newSplitConfig?: Record<string, unknown> | undefined;
  readonly readTearSize: () => Size | undefined;
  readonly readCollapseDrag?: () => CollapseDrag | null;
  /** A pressed view's target, or null if its view has no drop geometry. */
  readonly readSourceTarget?: (id: NodeId) => DropTarget | null | undefined;
  readonly readSourceNaturalSize?: DragEngineOptions['naturalSizeOf'];
  /** Reserve the wrapper id for a floating slot policy and reuse it at commit. */
  readonly readWrapperId?: (kind: 'stack' | 'split', other?: NodeId) => NodeId;
  readonly topmost?: DragEngineOptions['topmost'];
  /** Trials of this drag's plans, so preview and accept read one. */
  readonly trials?: DropTrials;
}
