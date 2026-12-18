import type { SerializedNode } from '../types.js';

/** v5 → v6: a pin was the index it held, which always matched the child's place in the order. Now it
 *  is a flag and its place is the index. Mutates `placement` — caller must clone first. */
export function migratePlacementToV6(placement: Record<string, unknown> | undefined): void {
  if (typeof placement?.pinned === 'number') placement.pinned = true;
}

export function migrateToV6(nodes: readonly SerializedNode[]): void {
  for (const node of nodes) migratePlacementToV6(node.membership?.placement);
}
