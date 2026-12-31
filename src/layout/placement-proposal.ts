import type { LayoutEvent, LayoutItem, PlacementProposal } from '../layout-types.js';
import type { NodeId } from '../node.js';

/** Groups required holding writes with the operation they make safe. */
export const APPLY_ATOMIC_PLACEMENT = Symbol('applyAtomicPlacement');

/** Notify a placement owner installed by observers of a committed write. */
export const HAND_OFF_COMMITTED_PLACEMENT = Symbol('handOffCommittedPlacement');

/** A move gesture must still be permitted when deferred writes begin. */
export const REQUIRES_UNLOCKED_MOVE = Symbol('requiresUnlockedMove');

export type AtomicPlacementProposals = readonly PlacementProposal[] & {
  [REQUIRES_UNLOCKED_MOVE]?: NodeId;
  [HAND_OFF_COMMITTED_PLACEMENT]?: true;
  [APPLY_ATOMIC_PLACEMENT]?: (write: () => void) => void;
};

/** A host cannot write a resize hold through a locked pane's placement controller. */
export const LOCKED_PLACEMENT_CONTROL = Symbol('lockedPlacementControl');
export type ControlledLayoutItem = LayoutItem & { [LOCKED_PLACEMENT_CONTROL]?: true };

/** Marks a proposal that only holds a pane at the extent it already draws. */
export const HOLDS_RENDERED = Symbol('holdsRendered');
export type HoldingProposal = PlacementProposal & { [HOLDS_RENDERED]?: true };

/** Queue placement owners until a seam transaction has restored sizes and hidden its victim. */
export const DEFER_PLACEMENT_OWNERS = Symbol('deferPlacementOwners');
export const REFRESH_PLACEMENT_PATCH = Symbol('refreshPlacementPatch');

export interface DeferredPlacementOptions {
  [DEFER_PLACEMENT_OWNERS]?: (() => void)[];
  [REFRESH_PLACEMENT_PATCH]?: (current: Record<string, unknown>) => Record<string, unknown>;
}

/** A keyboard endpoint is resolved against the handle’s live bounds. */
export const RESIZE_ENDPOINT = Symbol('resizeEndpoint');
export type EndpointResize = LayoutEvent & { [RESIZE_ENDPOINT]?: 'min' | 'max' };
