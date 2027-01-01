import type { Machine } from './fsm.js';
import type { LockSet } from './lock.js';
import type { FocusEvent, FocusState } from './machines/focus.js';
import type { LifecycleEvent, LifecycleState } from './machines/lifecycle.js';
import type { TransitEvent, TransitState } from './machines/transit.js';

/**
 * Opaque identifier for a node. Branded so a bare `string` can't be passed
 * where an id belongs; build one with `asNodeId`.
 */
export type NodeId = string & { readonly __brand: 'NodeId' };

/**
 * Brand a plain string as a `NodeId`. A cast, not a validation — the store
 * still rejects ids it doesn't know.
 */
export const asNodeId = (s: string): NodeId => s as NodeId;

/**
 * Optional consumer-defined label for what a node is. Conventional values when using the
 * shipped presets are `'panel'`, `'group'`, and `'zone'`. Drop acceptance can
 * match any `kind` through `accepts.kinds`, and React chrome maps can dispatch
 * on it. The node's capabilities come from its own configuration.
 */
export type NodeKind = string;

/**
 * Node-intrinsic sizing and rendering requests that layout strategies read.
 * Each field is honored only by the strategies implementing it — `stripStrategy`
 * clamps to `maxSize`, `gridStrategy` never reads it — and only on an axis that
 * strategy sizes, so `{ h: 'content' }` is inert in a horizontal strip. None of
 * it is a contract that a given rect comes back.
 */
export interface NodeHints {
  /** Floor for strategy clamping and resize-drag. */
  minSize?: { w: number; h: number };
  /** Ceiling for strategy clamping and resize-drag. */
  maxSize?: { w: number; h: number };
  preferredSize?: { w: number; h: number };
  /** @internal Axis of an inherited intrinsic footprint in a mixed strip. */
  reservePreferredSize?: 'w' | 'h';
  /**
   * Width ÷ height to keep when a strategy scales this node.
   * `justifiedStrategy` reads it before measured or preferred size. A strip
   * with non-stretch cross alignment derives the cross extent from this
   * ratio when the child has no explicit cross size. Grid fills its cell,
   * and the fixed-size packers and desktop preserve the item's own size.
   */
  aspect?: number;
  /**
   * Degrees this node is rotated about its own center. Unlike the `angle`
   * channel a pass such as `bow` emits, a turn *bears a footprint*: a strategy
   * that honors it reserves the rotated axis-aligned box, so siblings flow
   * around the turn. Any angle, not just quarter turns.
   *
   * Only `stripStrategy` reserves room for a turn. Grid fills the cell, the
   * packers and desktop use the requested size, and `justifiedStrategy`
   * still uses `aspect` when supplied.
   */
  turn?: number;
  /**
   * Per-axis request to be sized by measured content rather than by a hint or
   * a share. The core never measures: an adapter reports the measurement as
   * `LayoutItem.natural` and a strategy that understands it obliges. An axis
   * the strategy does not size is ignored. In a horizontal strip an unturned
   * pane uses the width, while a turned pane can also use content height to
   * determine how wide its rotated footprint is.
   */
  sizing?: { w?: 'content'; h?: 'content' };
  /**
   * Pixel extent a root asks of whoever arranges it, per axis. A root has no
   * parent and so no `placement.size`; a workspace seam writes the size it is
   * dragged to here, and `arrangeWorkspace` is the only reader. No strategy
   * honors it: a node with a parent states its size in `placement.size`.
   */
  size?: { w?: number; h?: number };
  /**
   * Set on a root that asks to be laid over the rest of its workspace. Like
   * `size`, `arrangeWorkspace` is the only reader, and a `zoom` passed to it
   * wins. A node with a parent is zoomed by its parent's `zoom` config.
   */
  zoom?: boolean;
  /**
   * How this container arranges its children. `'placed'` (the default) runs the
   * registered strategy and produces a rect per child. `'flow'` runs no
   * strategy: children render as ordinary in-flow elements and the consumer's
   * own CSS arranges them, so there are no placements, no affordances, no
   * `unplaced`, and no `sizing` measurement. Meaningless on a childless node.
   */
  render?: 'placed' | 'flow';
}

/** Hint values to set. An explicit undefined removes the corresponding hint. */
export type NodeHintsPatch = { [K in keyof NodeHints]?: NodeHints[K] | undefined };

/** Every node's state machine: `mounted → visible ↔ hidden → destroyed`. */
export type LifecycleCap = Machine<LifecycleState, LifecycleEvent>;
/** Guards a node's move between parents so a reparent is atomic. Carried on
 *  `membership`, so only a node with a parent has one. */
export type TransitCap = Machine<TransitState, TransitEvent>;
/** Tracks whether this node holds focus. Its presence is what makes a node
 *  focusable at all; the store enforces one focused node per tree. */
export type FocusCap = Machine<FocusState, FocusEvent>;

/**
 * The "can I have children?" capability. A node carrying it hosts children in
 * `childOrder` and lays them out with the strategy named by `strategyId`.
 * Independent of `MembershipCap`: a zone is a container with no membership, a
 * panel the reverse, and a group carries both.
 */
export interface ContainerCap {
  strategyId: string;
  /** Use JSON-safe config values when persisting snapshots as JSON. */
  config: unknown;
  /**
   * Canonical record of this container's children **and their order**. The
   * store is the source of truth: every mutation that adds, removes, moves, or
   * reorders a child rewrites this array. Layout strategies, the React
   * `useChildren` hook, snapshot/hydrate, and DnD all read from here.
   *
   * Today this is the *only* place child order lives. The declarative React
   * layer reconciles JSX sibling order into this array via
   * `Store.setChildOrder(parentId, orderedIds)`; a future iteration may move
   * to an order-keyed model (e.g. sparse fractional keys) so that concurrent
   * reorder operations don't have to round-trip the full permutation. Until
   * then, **treat this array as the single canonical ordering** and prefer
   * `setChildOrder` / `reorderInParent` / `moveNode` over mutating it.
   */
  childOrder: NodeId[];
  allowsPinning: boolean;
  /**
   * Collapse this container into its parent when a removal leaves it holding
   * exactly one child: the survivor is lifted into the grandparent at this
   * container's index, inheriting its placement, and this node is destroyed.
   *
   * Opt-in, because a zone a consumer created on purpose has to survive being
   * emptied. Off by default and never applied to a root, which has no
   * grandparent to lift into.
   */
  autoUnsplit?: boolean;
  /**
   * Remove this container when a removal leaves it with no children, as Golden
   * Layout removes a stack whose last tab is dragged out. Off by default, never
   * applied to a root, and not to a container registered empty.
   */
  autoPrune?: boolean;
  /**
   * The descendant of this container that most recently held focus. Maintained
   * by the store, not by consumers: written on `focusNode`, cleared when that
   * node is removed or reparented. Session-only — deliberately not serialized,
   * see the keyboard-navigation design.
   */
  lastFocusedId?: NodeId;
  /**
   * Children a stack with `fallback: 'recent'` showed before its current tab,
   * latest first. Maintained by the store, and session-only like
   * {@link lastFocusedId}: a restored stack starts with none.
   */
  recentIds?: readonly NodeId[];
  /** Use JSON-safe state values when persisting snapshots as JSON. */
  state?: unknown;
}

/**
 * The "do I have a parent?" capability, holding that parent's id and this
 * node's `placement` within it. `placement` describes this node *in this
 * parent* — but it is carried across a move rather than cleared, so a key that
 * only means something under the old parent arrives stale. Put anything
 * node-intrinsic in `node.meta`, which is scoped to say so.
 */
export interface MembershipCap {
  parentId: NodeId;
  /**
   * Per-membership bag of placement state. Reserved keys recognized by the
   * shipped layout strategies and React layer:
   *  - `pinned?: true` — this child holds its place in the parent's childOrder
   *     against third-party reorders. Set via `Store.setPinned`/`unpin`; read
   *     the slot with `Store.getPinnedIndex`.
   *  - `size?: { w?: number; h?: number }` — user intent, in **pixels**;
   *     honored by `stripStrategy` along its main axis. Either
   *     dimension is optional. A gutter drag stores a new `size` or `share`
   *     for the panes it moves. A split that wraps the pane clears its size
   *     because the group takes over the slot. Adding siblings beside the pane keeps
   *     its size. Clear `size` to return a pane to ratio control.
   *  - `span?: { cols?: number; rows?: number }` — user intent, in **cell
   *     counts**; honored by grid only. Kept separate from `size` so one key
   *     doesn't mean pixels under one strategy and cells under another.
   *  - `cell?: { col: number; row: number }` — the zero-based grid cell this
   *     child's top-left corner holds; honored by grid only. A move or reorder
   *     clears it, since both commit an index the cell would override.
   *  - `rank?: number` — paint rank in a flow parent or desktop window layer.
   *     Higher ranks paint on top, an unranked child counts as zero, and ties
   *     follow childOrder. A raise writes rank in place of moving the child.
   *  Free-form keys are ignored by core; consumers may add their own. Use
   *  JSON-safe values when persisting snapshots as JSON.
   */
  readonly placement: Readonly<Record<string, unknown>>;
  transit: TransitCap;
}

/**
 * The single shape every node in the tree takes. There is no window type and
 * no zone type: a node carries `lifecycle` plus any combination of the
 * optional `container` / `membership` / `focus` capabilities, and `kind` is a
 * free-form label the core never interprets. Zone, Group and Panel are React
 * presets over this shape, not distinct types.
 *
 * Build one with `createNode`; treat instances as immutable, since every store
 * mutation produces a fresh reference.
 */
export interface Node {
  id: NodeId;
  /** Free-form label for what the node is; see `NodeKind` JSDoc. Optional. */
  kind?: NodeKind;
  /** Use JSON-safe metadata when persisting snapshots as JSON. */
  meta?: Readonly<Record<string, unknown>>;
  /** Use JSON-safe activity values when persisting snapshots as JSON. */
  activity?: Readonly<Record<string, unknown>>;
  hints?: NodeHints;
  /** Optional numeric sort key used by container presets when reconciling
   *  sibling order. Lower values come first; ties preserve input order. */
  order?: number;
  lifecycle: LifecycleCap;

  container?: ContainerCap;
  membership?: MembershipCap;
  focus?: FocusCap;

  /** Permissions restricting what may be done to this node. Node-intrinsic,
   *  so a move never changes what is permitted. */
  lock?: LockSet;
}
