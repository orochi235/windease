import type { PlacementProposal } from '../layout-types.js';

/** Groups required holding writes with the operation they make safe. */
export const APPLY_ATOMIC_PLACEMENT = Symbol('applyAtomicPlacement');

export type AtomicPlacementProposals = readonly PlacementProposal[] & {
  [APPLY_ATOMIC_PLACEMENT]?: (write: () => void) => void;
};

/** Queue placement owners until a seam transaction has restored sizes and hidden its victim. */
export const DEFER_PLACEMENT_OWNERS = Symbol('deferPlacementOwners');
