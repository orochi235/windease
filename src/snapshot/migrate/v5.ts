import { CONTAINER_CONFIG_KEYS } from '../../container-config.js';
import { readCount, selectByCapacity } from '../../layout/capacity.js';
import { withShare } from '../../layout/strip/extent.js';
import { asNodeId } from '../../node.js';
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

export function isLegacySplit(id: string): boolean {
  return id === 'split' || id === 'binarySplit' || id === 'recursiveSplit';
}

const MAX_LEGACY_SPLIT_DEPTH = 500;

/** `container.state` is consumer data of unknown provenance — a cyclic or
 *  absurdly deep structure must fail the check rather than blow the stack,
 *  so migration can fall back instead of crashing hydrate. */
export function isLegacySplitTree(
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

/** Recreate the removed strategy's first recursive layout in child order. */
function initialSplitTree(
  direction: 'horizontal' | 'vertical',
  children: readonly SerializedNode[],
): LegacySplitTree | undefined {
  if (children.length === 0 || children.length - 1 > MAX_LEGACY_SPLIT_DEPTH) return undefined;
  let tree: LegacySplitTree = { kind: 'leaf', id: children[children.length - 1]!.id };
  for (let i = children.length - 2; i >= 0; i -= 1) {
    tree = {
      kind: 'split',
      direction,
      ratio: 0.5,
      a: { kind: 'leaf', id: children[i]!.id },
      b: tree,
    };
  }
  return tree;
}

/** The removed strategy laid `horizontal` children side by side along
 *  `rect.w` (x) and `vertical` children stacked along `rect.h` (y). */
function stripConfigFor(
  direction: 'horizontal' | 'vertical',
  gap: number,
  strict: boolean,
  savedCount = 2,
  shared: Record<string, unknown> = {},
): Record<string, unknown> {
  const { accepts } = shared;
  const admission = isRecord(accepts) ? accepts : {};
  const capAdmission = strict && savedCount > 2 && accepts !== false && accepts !== 'tear';
  return {
    ...shared,
    axis: direction === 'horizontal' ? 'x' : 'y',
    fill: true,
    gap,
    ...(strict ? { maxItems: Math.max(2, savedCount) } : {}),
    ...(capAdmission
      ? {
          accepts: {
            ...admission,
            max: typeof admission.max === 'number' && admission.max < 2 ? admission.max : 2,
          },
        }
      : {}),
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

/** Resolve the layout tree and keep unrepresented children as direct siblings. */
function resolveSplitTree(
  savedState: unknown,
  children: readonly SerializedNode[],
  direction: 'horizontal' | 'vertical',
  strict: boolean,
): { state: LegacySplitTree; omitted: string[]; fillsSinglePane: boolean } | undefined {
  let state = savedState;
  if (state == null) {
    const visible = children.filter((child) => child.lifecycle === 'visible');
    if (strict && visible.length > 2) return undefined;
    state = initialSplitTree(
      direction,
      visible.length > 0 ? visible : children.filter((child) => child.lifecycle === 'mounted'),
    );
  }
  if (!isLegacySplitTree(state)) return undefined;
  const leafIds = collectLeafIds(state);
  if (!leafIds) return undefined;

  const childIds = new Set(children.map(({ id }) => id));
  const prune = (node: LegacySplitTree): LegacySplitTree | undefined => {
    if (node.kind === 'leaf') return childIds.has(node.id) ? node : undefined;
    const a = prune(node.a);
    const b = prune(node.b);
    if (a === node.a && b === node.b) return node;
    return a && b ? { ...node, a, b } : (a ?? b);
  };
  const surviving = prune(state);
  if (!surviving) return undefined;
  return {
    state: surviving,
    fillsSinglePane: state.kind === 'leaf',
    omitted: children.filter(({ id }) => !leafIds.has(id)).map(({ id }) => id),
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
  removeSplitAxisSize(secondPlacement, key);
}

function removeSplitAxisSize(
  placement: NonNullable<SerializedNode['membership']>['placement'],
  key: 'w' | 'h',
): void {
  if (!isRecord(placement.size) || !(key in placement.size)) return;
  const { [key]: _ignored, ...crossSize } = placement.size;
  if (Object.keys(crossSize).length === 0) delete placement.size;
  else placement.size = crossSize;
}

function restoreSplitSizing(
  direction: 'horizontal' | 'vertical',
  children: readonly SerializedNode[],
  ignoresAxisSize: boolean,
  pair?: readonly [SerializedNode | undefined, SerializedNode | undefined],
): void {
  const axis = direction === 'horizontal' ? 'x' : 'y';
  if (pair && !ignoresAxisSize) preserveFirstExplicitSize(pair[0], pair[1], axis);
  // Migrated ratios are discarded. Equal shares keep preferred sizes from
  // changing that division, including when a saved child is shown later.
  for (const { membership } of children) {
    if (membership) {
      const { placement } = membership;
      if (ignoresAxisSize) removeSplitAxisSize(placement, axis === 'x' ? 'w' : 'h');
      placement.share = withShare(placement.share, axis, 1);
    }
  }
}

/**
 * v4 → v5: the removed split strategy's containers carried a binary tree in
 * `container.state`. Rebuild it as nested strip groups so the leaves survive
 * the strategy's removal: the root split reuses its node, each nested split
 * mints a new group node, and `ratio` is dropped (strip has no equivalent).
 *
 * `container.state` is consumer data of unknown provenance — a snapshot
 * written by code we don't control, possibly hand-edited or drifted. Anything
 * malformed or reduced to fewer than two leaves after stale links are removed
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
      let fill = config.fill !== false;
      if (!fill) {
        const visible = container.childOrder.flatMap((id) => {
          const child = byId.get(id);
          if (child?.lifecycle !== 'visible') return [];
          const placement = child.membership?.placement;
          return [{ id, placement: { pinned: placement?.pinned === true } }];
        });
        const cap = readCount(config.maxItems) ?? visible.length;
        const { placed } = selectByCapacity(visible, cap);
        fill = placed.some(({ id }) => {
          const size = byId.get(id)?.membership?.placement.size;
          return isRecord(size) && typeof size.h === 'number';
        });
      }
      // The legacy explicit-size path always filled the leftover height. Keep
      // that policy even if the explicit size is later cleared.
      container.strategyId = 'strip';
      container.config = { ...config, axis: 'y', fill };
      delete container.state;
      continue;
    }
    const binary = container.strategyId === 'binarySplit';
    const recursive = container.strategyId === 'recursiveSplit';
    if (!isLegacySplit(container.strategyId)) continue;
    // The first split strategies did not read placement.size. Binary saved a
    // ratio without a tree, and recursive's initial tree was always horizontal.
    const ignoresAxisSize = binary || recursive;
    const savedState = binary ? undefined : container.state;
    const originalChildOrder = container.childOrder;
    const strict = binary || (!recursive && config.recursive === false);
    const defaultDirection =
      !recursive && config.direction === 'vertical' ? 'vertical' : 'horizontal';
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
    const savedChildren = directChildren(originalChildOrder);
    const flatten = (reason: string): void => {
      const visible = savedChildren.filter(({ lifecycle }) => lifecycle === 'visible');
      restoreSplitSizing(
        defaultDirection,
        savedChildren,
        ignoresAxisSize,
        visible.length === 2 ? [visible[0], visible[1]] : undefined,
      );
      container.config = stripConfigFor(
        defaultDirection,
        gap,
        strict,
        savedChildren.length,
        shared,
      );
      trace('store', `snapshot: split container ${sn.id} kept flat — ${reason}`);
    };

    const resolved = resolveSplitTree(savedState, savedChildren, defaultDirection, strict);
    if (resolved?.state.kind === 'leaf' && resolved.fillsSinglePane) {
      const placement = byId.get(resolved.state.id)?.membership?.placement;
      if (placement) removeSplitAxisSize(placement, defaultDirection === 'horizontal' ? 'w' : 'h');
    }
    if (!resolved || resolved.state.kind === 'leaf') {
      flatten('no usable split branches');
      continue;
    }
    const { state, omitted } = resolved;
    container.config = stripConfigFor(state.direction, gap, strict, 2 + omitted.length, shared);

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
      restoreSplitSizing(
        node.direction,
        children,
        ignoresAxisSize,
        node.a.kind === 'leaf' && node.b.kind === 'leaf' ? [children[0], children[1]] : undefined,
      );
      const lock = {
        ...(sn.lock?.arrange ? { arrange: true } : {}),
        ...(sn.lock?.accept ? { accept: true } : {}),
        ...(sn.lock?.dragOut ? { dragOut: true } : {}),
      };
      const group: SerializedNode = {
        id: groupId,
        kind: 'group',
        lifecycle: 'visible',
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

    const first = convert(state.a, [0], sn.id);
    const second = convert(state.b, [1], sn.id);
    const children = directChildren([first, second, ...omitted]);
    restoreSplitSizing(
      state.direction,
      children,
      ignoresAxisSize,
      state.a.kind === 'leaf' && state.b.kind === 'leaf' ? [children[0], children[1]] : undefined,
    );
    let order = [first, second];
    if (omitted.length > 0) {
      const indexOf = new Map(originalChildOrder.map((id, index) => [id, index]));
      const firstLeafIndex = (node: LegacySplitTree): number =>
        node.kind === 'leaf'
          ? indexOf.get(node.id)!
          : Math.min(firstLeafIndex(node.a), firstLeafIndex(node.b));
      const firstIndex = firstLeafIndex(state.a);
      const secondIndex = firstLeafIndex(state.b);
      const beforeFirst: string[] = [];
      const beforeSecond: string[] = [];
      const afterBoth: string[] = [];
      for (const id of omitted) {
        const index = indexOf.get(id)!;
        if (index < firstIndex) beforeFirst.push(id);
        else if (index < secondIndex) beforeSecond.push(id);
        else afterBoth.push(id);
      }
      order = [...beforeFirst, first, ...beforeSecond, second, ...afterBoth];
    }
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
