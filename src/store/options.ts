import type { AttachedHost } from '../focus/strategy-visibility.js';
import type { AnyLayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { DepartureStanding } from './lifecycle.js';

/** `container.strategyId` a stack carries. Named here because `stackNodes`
 *  recognises an existing stack by it. */
export const STACK_STRATEGY_ID = 'stack';
/**
 * The strategy `splitInto` gives the group it mints. Exported because the drop
 * preview runs it against the prospective slot; a preview that guessed a
 * different one would disagree with the layout the drop produces.
 */
export const SPLIT_STRATEGY_ID = 'strip';
/** `container.strategyId` of a container declared without a strategy, whose children the browser
 *  flows (`hints.render: 'flow'`). */
export const FLOW_STRATEGY_ID = 'flow';

/** Whether a container was declared without a strategy, so its config describes the flow. */
export function declaresNoStrategy(container: { strategyId: string } | undefined): boolean {
  return container?.strategyId === FLOW_STRATEGY_ID;
}

/** Per-call overrides accepted by mutating store methods. */
export interface MutateOptions {
  /** Bypass lock guards for this call. */
  force?: boolean;
}

/** Options for moving or reordering nodes. */
export interface MoveOptions extends MutateOptions {
  /** Release a grid cell even when inserting at the existing child-order index. */
  clearCell?: boolean;
  /** Patch each node before arrival hooks. A cell puts the whole batch in it. Use `setPinned` for pins. */
  arrivalPlacement?: Record<string, unknown> & { pinned?: never };
}

/** Identifies the destination whose own accept lock cannot block initial filling. */
export const FILL_NEW_WRAPPER = Symbol('fillNewWrapper');
/** Keep these source containers intact while filling a replacement wrapper. */
export const KEEP_REPLACED_SLOT_PARENT = Symbol('keepReplacedSlotParent');
/** Stack operations own activation even when the normal drop policy is unset. */
export const STACK_ARRIVAL = Symbol('stackArrival');

/** Whether a reconciled declaration itself selects a tab, when its patch may carry the live
 *  selection along with the bag that holds it. */
export const DECLARES_SELECTION = Symbol('declaresSelection');
export const REPLACE_CONFIG = Symbol('replaceConfig');
export type ConfigWriteOptions = MutateOptions & {
  [DECLARES_SELECTION]?: boolean;
  [REPLACE_CONFIG]?: boolean;
};

export const STATE_DRAWING_HOST = Symbol('stateDrawingHost');
export type StateWriteOptions = MutateOptions & {
  [STATE_DRAWING_HOST]?: AttachedHost | undefined;
};

/** Apply a prevalidated dock's metadata before the move announces arrival. */
export const APPLY_DOCK_METADATA = Symbol('applyDockMetadata');

/** Place a pane whose move has settled: its old parent is pruned or unsplit, and
 *  its new parent's host has not been told of it yet. */
export const PLACE_ARRIVAL = Symbol('placeArrival');

/** Expand a group into its outer slot before removing its record. */
export const REPLACE_GROUP_SLOT = Symbol('replaceGroupSlot');
export type GroupReplacementMoveOptions = MoveOptions & {
  [REPLACE_GROUP_SLOT]?: { groupId: NodeId; promote?: () => void };
  [KEEP_REPLACED_SLOT_PARENT]?: ReadonlySet<NodeId>;
};

/** Transfer the previous slot to the wrapper before its pane moves. */
export const RELEASE_INHERITED_PIN = Symbol('releaseInheritedPin');

/** Hears which strategy's `depart` handled a pane leaving its parent. */
export const DEPARTED = Symbol('departed');
export type DepartureAnswer = (id: NodeId, parentId: NodeId, strategy: AnyLayoutStrategy) => void;

export type WrapperMoveOptions = MoveOptions & {
  [RELEASE_INHERITED_PIN]?: true;
  [DEPARTED]?: DepartureAnswer | undefined;
  [APPLY_DOCK_METADATA]?: ((id: NodeId) => void) | undefined;
  [FILL_NEW_WRAPPER]?: NodeId;
  [PLACE_ARRIVAL]?: (id: NodeId) => void;
  [KEEP_REPLACED_SLOT_PARENT]?: ReadonlySet<NodeId>;
  [STACK_ARRIVAL]?: boolean;
};

/** Options for {@link Store.unregisterNode}. */
export interface UnregisterOptions extends MutateOptions {
  /** Move the node's children here, in the same transaction, instead of
   *  destroying them with it. A lock that would refuse the move throws unless
   *  `force` is set, and nothing changes. */
  rehome?: NodeId;
}

/** Require a rehome to leave the old container empty before it is removed. */
export const REQUIRE_EMPTY_REHOME = Symbol('requireEmptyRehome');

/** Binding-owned descendants to remove inside a rehome transaction. */
export const DESTROY_BEFORE_REHOME = Symbol('destroyBeforeRehome');
/** Give a mounting system time to finish a parent binding's own teardown. */
export const DEFER_PARENT_COALESCENCE = Symbol('deferParentCoalescence');
/** Local child transfers that precede the removal of an enclosing binding. */
export const REHOME_NESTED_BINDINGS = Symbol('rehomeNestedBindings');
export type NestedRehomes = ReadonlyMap<NodeId, { to: NodeId; owned: ReadonlySet<NodeId> }>;
/** The tab order before a replacement temporarily moved the departing slot. */
export const REPLACED_SLOT_TABS = Symbol('replacedSlotTabs');

export type BindingRehomeOptions = UnregisterOptions & {
  [REPLACED_SLOT_TABS]?: DepartureStanding;
  [REQUIRE_EMPTY_REHOME]?: true;
  [DESTROY_BEFORE_REHOME]?: readonly NodeId[];
  [DEFER_PARENT_COALESCENCE]?: (coalesce: () => void) => void;
  [REHOME_NESTED_BINDINGS]?: NestedRehomes;
};

/** How a turn is eased. `t` and the return are both 0…1. */
export type Ease = (t: number) => number;

export interface TurnOptions {
  /** Duration in ms. Absent, zero or unusable sets the angle outright. */
  ms?: number;
  /** Defaults to a cubic that starts and ends at rest. */
  ease?: Ease;
}
