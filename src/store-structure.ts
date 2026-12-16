/** Internal slot handoff shared with the structural split operations. */
export const RESTORE_REPLACEMENT_SLOT = Symbol('restoreReplacementSlot');

/** Internal ordering for a graft whose snapshot already supplies the new cell. */
export const ORDER_GRAFT_ROOT = Symbol('orderGraftRoot');

/** Check whether a structural operation may begin before writing its metadata. */
export const ASSERT_STRUCTURAL_CHANGE = Symbol('assertStructuralChange');

/** A node's turn still running, which the rollback tests compare. */
export const PENDING_TURN = Symbol('pendingTurn');
