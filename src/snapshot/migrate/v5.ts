import { CONTAINER_CONFIG_KEYS } from '../../container-config.js';
import { withShare } from '../../layout/strip/extent.js';
import { asNodeId, type NodeHints } from '../../node.js';
import { heldSlots, preservePinsAfterRemoval } from '../../pinning.js';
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
  strict: boolean,
  savedCount = 2,
): Record<string, unknown> {
  return {
    axis: direction === 'horizontal' ? 'x' : 'y',
    fill: true,
    gap,
    ...(strict ? { maxItems: Math.max(2, savedCount) } : {}),
  };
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

/** The legacy strategy built trees from visible children. Keep valid
 *  unrepresented children so they can still be shown after migration. */
function childrenOutsideTree(
  state: LegacySplitTree,
  childOrder: readonly string[],
  byId: Map<string, SerializedNode>,
  parentId: string,
): string[] | null {
  const leafIds = collectLeafIds(state);
  if (!leafIds) return null;
  const order = new Set(childOrder);
  if (childOrder.length !== order.size) return null;
  for (const id of leafIds) {
    if (!order.has(id) || byId.get(id)?.membership?.parentId !== parentId) return null;
  }
  const omitted: string[] = [];
  for (const id of order) {
    if (leafIds.has(id)) continue;
    const child = byId.get(id);
    if (child?.membership?.parentId !== parentId || child.lifecycle === 'visible') return null;
    omitted.push(id);
  }
  return omitted;
}

/** Carry the legacy subtree bounds to the new pane the outer strip resizes. */
function splitGroupHints(
  direction: 'horizontal' | 'vertical',
  gap: number,
  a?: NodeHints,
  b?: NodeHints,
): NodeHints {
  const axis = direction === 'horizontal' ? 'w' : 'h';
  const read = (extent: number | undefined, fallback: number) =>
    typeof extent === 'number' && Number.isFinite(extent) && extent >= 0 ? extent : fallback;
  const lower = (key: 'w' | 'h') => {
    const first = read(a?.minSize?.[key], 0);
    const second = read(b?.minSize?.[key], 0);
    return key === axis
      ? Math.max(0, Math.min(first + second + gap, Number.MAX_VALUE))
      : Math.max(first, second);
  };
  const upper = (key: 'w' | 'h') => {
    const first = read(a?.maxSize?.[key], Infinity);
    const second = read(b?.maxSize?.[key], Infinity);
    return key === axis ? Math.max(0, first + second + gap) : Math.min(first, second);
  };
  const minSize = { w: lower('w'), h: lower('h') };
  const maxW = upper('w');
  const maxH = upper('h');
  return {
    ...(minSize.w > 0 || minSize.h > 0 ? { minSize } : {}),
    ...(Number.isFinite(maxW) || Number.isFinite(maxH)
      ? { maxSize: { w: Math.min(maxW, Number.MAX_VALUE), h: Math.min(maxH, Number.MAX_VALUE) } }
      : {}),
  };
}

/** A legacy split gave priority to the first visible leaf with an explicit size. */
function preserveFirstExplicitSize(
  firstNode: SerializedNode | undefined,
  secondNode: SerializedNode | undefined,
  axis: 'x' | 'y',
): void {
  if (firstNode?.lifecycle !== 'visible' || secondNode?.lifecycle !== 'visible') return;
  const key = axis === 'x' ? 'w' : 'h';
  const first = firstNode.membership?.placement.size;
  const secondPlacement = secondNode.membership?.placement;
  const second = secondPlacement?.size;
  if (
    !isRecord(first) ||
    !isRecord(second) ||
    !secondPlacement ||
    !Number.isFinite(first[key]) ||
    !Number.isFinite(second[key])
  )
    return;
  const { [key]: _ignored, ...crossSize } = second;
  if (Object.keys(crossSize).length === 0) delete secondPlacement.size;
  else secondPlacement.size = crossSize;
}

function restoreSplitSizing(
  direction: 'horizontal' | 'vertical',
  children: readonly SerializedNode[],
  pair?: readonly [SerializedNode | undefined, SerializedNode | undefined],
): void {
  const axis = direction === 'horizontal' ? 'x' : 'y';
  if (pair) preserveFirstExplicitSize(pair[0], pair[1], axis);
  const placements = children.flatMap(({ membership }) =>
    membership ? [membership.placement] : [],
  );
  const key = axis === 'x' ? 'w' : 'h';
  if (placements.some(({ size }) => isRecord(size) && Number.isFinite(size[key]))) return;
  // Migrated ratios are discarded. Equal shares keep preferred sizes from
  // changing that division, including when a saved child is shown later.
  for (const placement of placements) placement.share = withShare(placement.share, axis, 1);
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
export function migrateToV5(nodes: SerializedNode[], reservedIds?: Iterable<string>): void {
  const byId = new Map(nodes.map((sn) => [sn.id, sn] as const));
  const usedIds = new Set(reservedIds);
  for (const id of byId.keys()) usedIds.add(id);

  for (const sn of [...nodes]) {
    const container = sn.container;
    if (!container) continue;
    const config = isRecord(container.config) ? container.config : {};
    // The tab stack arrived after v5. Older snapshots use a vertical row.
    if (container.strategyId === 'stack') {
      container.strategyId = 'strip';
      container.config = {
        ...config,
        axis: 'y',
        fill: typeof config.fill === 'boolean' ? config.fill : true,
      };
      delete container.state;
      continue;
    }
    if (container.strategyId !== 'split') continue;
    const state = container.state;
    const originalChildOrder = container.childOrder;
    const strict = config.recursive === false;
    const defaultDirection = config.direction === 'vertical' ? 'vertical' : 'horizontal';
    const gap =
      typeof config.gutterSize === 'number' && Number.isFinite(config.gutterSize)
        ? config.gutterSize
        : 4;
    const shared = Object.fromEntries(
      Object.entries(config).filter(([key]) => CONTAINER_CONFIG_KEYS.has(key)),
    );
    container.strategyId = 'strip';
    delete container.state;

    const directChildren = (order: readonly string[]) =>
      order.flatMap((id) => {
        const child = byId.get(id);
        return child ? [child] : [];
      });
    const flatten = (reason: string): void => {
      const children = directChildren(originalChildOrder).filter(
        ({ membership }) => membership?.parentId === sn.id,
      );
      const visible = children.filter(({ lifecycle }) => lifecycle === 'visible');
      restoreSplitSizing(
        defaultDirection,
        children,
        visible.length === 2 ? [visible[0], visible[1]] : undefined,
      );
      container.config = {
        ...shared,
        ...stripConfigFor(defaultDirection, gap, strict, children.length),
      };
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
    const omitted = childrenOutsideTree(state, originalChildOrder, byId, sn.id);
    if (!omitted) {
      flatten("tree's leaves don't match its visible children");
      continue;
    }
    container.config = {
      ...shared,
      ...stripConfigFor(state.direction, gap, strict, 2 + omitted.length),
    };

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
    const convert = (node: LegacySplitTree, path: number[], parentId: string): string => {
      if (node.kind === 'leaf') {
        const leaf = byId.get(node.id);
        if (leaf?.membership) {
          const { pinned, ...placement } = leaf.membership.placement;
          const allowsPinning = container.allowsPinning;
          if (allowsPinning && pinned === true) placement.pinned = true;
          leaf.membership = { parentId, placement };
        }
        return node.id;
      }
      const groupId = mintId(path);
      const childOrder = [
        convert(node.a, [...path, 0], groupId),
        convert(node.b, [...path, 1], groupId),
      ];
      const children = directChildren(childOrder);
      const [a, b] = children;
      restoreSplitSizing(
        node.direction,
        children,
        node.a.kind === 'leaf' && node.b.kind === 'leaf' ? [a, b] : undefined,
      );
      const hints = splitGroupHints(node.direction, gap, a?.hints, b?.hints);
      const lock = {
        ...(sn.lock?.arrange ? { arrange: true } : {}),
        ...(sn.lock?.accept ? { accept: true } : {}),
        ...(sn.lock?.dragOut ? { dragOut: true } : {}),
      };
      const group: SerializedNode = {
        id: groupId,
        kind: 'group',
        lifecycle: 'visible',
        ...(hints.minSize || hints.maxSize ? { hints } : {}),
        ...(Object.keys(lock).length > 0 ? { lock } : {}),
        membership: { parentId, placement: {} },
        container: {
          strategyId: 'strip',
          config: stripConfigFor(node.direction, gap, strict),
          childOrder,
          allowsPinning: container.allowsPinning,
        },
      };
      byId.set(groupId, group);
      nodes.push(group);
      return groupId;
    };

    const order = [convert(state.a, [0], sn.id), convert(state.b, [1], sn.id), ...omitted];
    const children = directChildren(order);
    restoreSplitSizing(
      state.direction,
      children,
      state.a.kind === 'leaf' && state.b.kind === 'leaf' ? [children[0], children[1]] : undefined,
    );
    if (!container.allowsPinning || omitted.length === 0) {
      container.childOrder = order;
      continue;
    }
    const outsideTree = new Set(omitted);
    const slotOf = heldSlots(
      originalChildOrder.map(asNodeId),
      (id) => outsideTree.has(id) && byId.get(id)?.membership?.placement.pinned === true,
    );
    container.childOrder = preservePinsAfterRemoval(order.map(asNodeId), slotOf);
  }
}
