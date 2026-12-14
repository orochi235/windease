import { isRecord } from '../../same-config.js';
import { trace } from '../../trace.js';
import type { SerializedNode } from '../types.js';

/** Shape of the removed split layout strategy's `container.state`. Kept as a
 *  local type rather than imported — that strategy's module is gone. */
type LegacySplitTree =
  | { kind: 'leaf'; id: string }
  | {
      kind: 'split';
      direction: 'horizontal' | 'vertical';
      ratio: number;
      a: LegacySplitTree;
      b: LegacySplitTree;
    };

const MAX_LEGACY_SPLIT_DEPTH = 500;

/** `container.state` is consumer data of unknown provenance — a cyclic or
 *  absurdly deep structure must fail the check rather than blow the stack,
 *  so migration can fall back instead of crashing hydrate. */
function isLegacySplitTree(
  v: unknown,
  seen: WeakSet<object> = new WeakSet(),
  depth = 0,
): v is LegacySplitTree {
  if (!v || typeof v !== 'object') return false;
  if (depth > MAX_LEGACY_SPLIT_DEPTH || seen.has(v)) return false;
  seen.add(v);
  const o = v as Record<string, unknown>;
  if (o.kind === 'leaf') return typeof o.id === 'string';
  if (o.kind === 'split') {
    return (
      (o.direction === 'horizontal' || o.direction === 'vertical') &&
      isLegacySplitTree(o.a, seen, depth + 1) &&
      isLegacySplitTree(o.b, seen, depth + 1)
    );
  }
  return false;
}

/** The removed strategy laid `horizontal` children side by side along
 *  `rect.w` (x) and `vertical` children stacked along `rect.h` (y). */
function stripConfigFor(
  direction: 'horizontal' | 'vertical',
  gap: number,
): Record<string, unknown> {
  return { axis: direction === 'horizontal' ? 'x' : 'y', fill: true, gap };
}

/** Every leaf id reachable from `node`, or `null` if one repeats — a tree
 *  that names the same node twice can't be reparented safely. */
function collectLeafIds(node: LegacySplitTree): Set<string> | null {
  const ids = new Set<string>();
  const walk = (n: LegacySplitTree): boolean => {
    if (n.kind === 'leaf') {
      if (ids.has(n.id)) return false;
      ids.add(n.id);
      return true;
    }
    return walk(n.a) && walk(n.b);
  };
  return walk(node) ? ids : null;
}

/** A split tree only earns a rebuild if its leaves are exactly the
 *  container's original children: no repeats, none naming a node absent
 *  from the snapshot, and none of the container's children left uncovered. */
function treeMatchesChildren(
  state: LegacySplitTree,
  childOrder: readonly string[],
  byId: Map<string, SerializedNode>,
  parentId: string,
): boolean {
  const leafIds = collectLeafIds(state);
  if (!leafIds) return false;
  for (const id of leafIds) {
    if (byId.get(id)?.membership?.parentId !== parentId) return false;
  }
  const order = new Set(childOrder);
  if (leafIds.size !== order.size || childOrder.length !== order.size) return false;
  for (const id of order) {
    if (!leafIds.has(id)) return false;
  }
  return true;
}

/**
 * v4 → v5: the removed split strategy's containers carried a binary tree in
 * `container.state`. Rebuild it as nested strip groups so the leaves survive
 * the strategy's removal: the root split reuses its node, each nested split
 * mints a new group node, and `ratio` is dropped (strip has no equivalent).
 *
 * `container.state` is consumer data of unknown provenance — a snapshot
 * written by code we don't control, possibly hand-edited or drifted. Anything
 * that doesn't validate as a coherent tree over the container's own children
 * falls back to a flat strip with `childOrder` left untouched, rather than
 * throwing and bricking the snapshot.
 */
export function migrateToV5(nodes: SerializedNode[]): void {
  const byId = new Map(nodes.map((sn) => [sn.id, sn] as const));
  const usedIds = new Set(nodes.map((sn) => sn.id));

  for (const sn of [...nodes]) {
    const container = sn.container;
    if (container?.strategyId !== 'split') continue;
    const state = container.state;
    const originalChildOrder = container.childOrder;
    const config = isRecord(container.config) ? container.config : {};
    const defaultDirection = config.direction === 'vertical' ? 'vertical' : 'horizontal';
    const gap =
      typeof config.gutterSize === 'number' && Number.isFinite(config.gutterSize)
        ? config.gutterSize
        : 4;
    container.strategyId = 'strip';
    delete container.state;

    const flatten = (reason: string): void => {
      container.config = stripConfigFor(defaultDirection, gap);
      trace('store', `snapshot: split container ${sn.id} kept flat — ${reason}`);
    };

    if (!isLegacySplitTree(state)) {
      flatten('state is not a recognizable split tree');
      continue;
    }
    // A degenerate single-item split serializes its state as a bare leaf —
    // nothing to rebuild beyond the strategy swap already done above.
    if (state.kind === 'leaf') {
      flatten('single-leaf state, nothing to rebuild');
      continue;
    }
    if (!treeMatchesChildren(state, originalChildOrder, byId, sn.id)) {
      flatten("tree's leaves don't match childOrder one-to-one");
      continue;
    }
    container.config = stripConfigFor(state.direction, gap);

    const mintId = (path: number[]): string => {
      let candidate = `${sn.id}:s${path.join('')}`;
      let suffix = 2;
      while (usedIds.has(candidate)) {
        candidate = `${sn.id}:s${path.join('')}_${suffix}`;
        suffix += 1;
      }
      usedIds.add(candidate);
      return candidate;
    };

    // Returns the id to place in `parentId`'s childOrder for `node`: the
    // node's own id (reparented) for a leaf, or a freshly minted group id
    // for a nested split, whose own children are built recursively.
    const convert = (
      node: LegacySplitTree,
      path: number[],
      parentId: string,
      slot: number,
    ): string => {
      if (node.kind === 'leaf') {
        const leaf = byId.get(node.id);
        if (leaf?.membership) {
          const { pinned, ...placement } = leaf.membership.placement;
          const allowsPinning = parentId !== sn.id || container.allowsPinning;
          if (allowsPinning && (typeof pinned === 'number' || pinned === true))
            placement.pinned = slot;
          leaf.membership = { parentId, placement };
        }
        return node.id;
      }
      const groupId = mintId(path);
      const childOrder = [
        convert(node.a, [...path, 0], groupId, 0),
        convert(node.b, [...path, 1], groupId, 1),
      ];
      const group: SerializedNode = {
        id: groupId,
        kind: 'group',
        lifecycle: 'visible',
        membership: { parentId, placement: {} },
        container: {
          strategyId: 'strip',
          config: stripConfigFor(node.direction, gap),
          childOrder,
          allowsPinning: true,
        },
      };
      byId.set(groupId, group);
      nodes.push(group);
      return groupId;
    };

    container.childOrder = [convert(state.a, [0], sn.id, 0), convert(state.b, [1], sn.id, 1)];
  }
}
