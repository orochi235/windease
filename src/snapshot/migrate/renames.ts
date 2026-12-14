import type { SerializedNode } from '../types.js';

/**
 * Back-compat: snapshots written before the `childIds` → `childOrder`
 * rename used `container.childIds`. Normalize any such node in-place so
 * downstream code can assume `container.childOrder` is present.
 */
export function normalizeLegacyChildOrder(nodes: SerializedNode[]): void {
  for (const sn of nodes) {
    if (!sn.container) continue;
    const c = sn.container as typeof sn.container & { childIds?: string[] };
    if (c.childOrder === undefined && Array.isArray(c.childIds)) {
      c.childOrder = c.childIds;
      delete c.childIds;
    }
  }
}

/**
 * Back-compat: v2 snapshots named the parent-membership capability `slot`.
 * The shapes are identical, so a key rename is the whole migration.
 */
export function normalizeLegacyMembership(nodes: SerializedNode[]): void {
  for (const sn of nodes) {
    const legacy = sn as SerializedNode & { slot?: SerializedNode['membership'] };
    if (legacy.membership === undefined && legacy.slot !== undefined) {
      legacy.membership = legacy.slot;
      delete legacy.slot;
    }
  }
}
