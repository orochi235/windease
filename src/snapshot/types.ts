import type { LockSet } from '../lock.js';
import type { NodeHints, NodeKind } from '../node.js';

/**
 * One node's JSON-safe form. Capability machines are flattened to their
 * current state name and rebuilt on hydrate; `transit` is omitted entirely,
 * since a move in flight is not a state worth restoring.
 * @group Snapshots
 */
export interface SerializedNode {
  id: string;
  kind?: NodeKind;
  meta?: Record<string, unknown>;
  activity?: Record<string, unknown>;
  hints?: NodeHints;
  /** See `Node.order`. */
  order?: number;
  lifecycle: 'mounted' | 'visible' | 'hidden';
  container?: {
    strategyId: string;
    config: unknown;
    childOrder: string[];
    allowsPinning: boolean;
    autoUnsplit?: boolean;
    autoPrune?: boolean;
    state?: unknown;
  };
  membership?: {
    parentId: string;
    placement: Record<string, unknown>;
  };
  focus?: { state: 'focused' | 'blurred' };
  lock?: LockSet;
}

/**
 * A whole store, or one subtree, as JSON. `version` is checked on read and a
 * mismatch throws rather than being migrated silently.
 * @group Snapshots
 */
export interface SerializedStore {
  version: 5;
  nodes: SerializedNode[];
  rootIds: string[];
  focusedId: string | null;
  /**
   * Present only on a subtree snapshot: the placement the root held in the
   * parent it was serialized out of. `graft` restores it; `deserialize`
   * ignores it, since a store root has no parent to be placed in.
   */
  rootPlacement?: Record<string, unknown>;
}
