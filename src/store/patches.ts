import { CapabilityMissingError, InvariantViolationError } from '../errors.js';
import { type LockAxis, type LockSet, resolveLock } from '../lock.js';
import type { MembershipCap, Node, NodeHints, NodeHintsPatch, NodeId, NodeKind } from '../node.js';
import { trace } from '../trace.js';
import {
  assertUnlocked,
  requireNode,
  type StoreCore,
  stageMembershipReplacement,
  stageNodeReplacement,
} from './core.js';
import type { MutateOptions } from './options.js';
import { scheduleNotify, stageDirty } from './transaction.js';
import { writeNode, writeTurn } from './write.js';

/** Validate a placement patch without writing it; returns the membership it would patch. */
export function assertPlacementPatch(
  c: StoreCore,
  id: NodeId,
  patch: Record<string, unknown>,
  opts?: MutateOptions,
): MembershipCap {
  const node = requireNode(c, id);
  if (!node.membership) {
    throw new CapabilityMissingError(id, 'membership', 'patchPlacement');
  }
  // `span` (grid cells) and `share` (a fraction of a strip) are `size` in
  // other units; all three are the resize axis.
  if ('size' in patch || 'span' in patch || 'share' in patch) {
    assertUnlocked(c, id, 'resize', 'patchPlacement', opts);
  }
  // Unlike `size`, a direct `pinned` write can't be lock-gated and allowed through:
  // it skips the bounds check and displacement routing, desyncing it from childOrder.
  if ('pinned' in patch) {
    throw new InvariantViolationError(
      'pinned-reserved',
      `patchPlacement cannot write 'pinned' directly on ${id}; use setPinned/unpin`,
      { id },
    );
  }
  return node.membership;
}

function mergeFields(
  prev: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>>,
  equal: (left: unknown, right: unknown) => boolean = (left, right) => left === right,
) {
  const next = new Map(Object.entries(prev));
  const changes = new Map<string, { from: unknown; to: unknown }>();
  for (const [key, value] of Object.entries(patch)) {
    const from = next.get(key);
    if (value === undefined) {
      if (next.delete(key)) changes.set(key, { from, to: undefined });
    } else if (!next.has(key) || !equal(from, value)) {
      next.set(key, value);
      changes.set(key, { from, to: value });
    }
  }
  return { next: Object.fromEntries(next), changes: Object.fromEntries(changes) };
}

function stableHint(value: unknown): string | undefined {
  return JSON.stringify(value, (_key, entry: unknown) =>
    entry !== null && typeof entry === 'object' && !Array.isArray(entry)
      ? Object.fromEntries(
          Object.keys(entry)
            .sort()
            .map((key) => [key, (entry as Record<string, unknown>)[key]]),
        )
      : entry,
  );
}

export function patchPlacement(
  c: StoreCore,
  id: NodeId,
  patch: Record<string, unknown>,
  opts?: MutateOptions,
): void {
  assertPlacementPatch(c, id, patch, opts);
  applyPlacementPatch(c, id, patch);
}

/** Finish a prevalidated structural edit with the membership as it stands now. */
export function applyPlacementPatch(
  c: StoreCore,
  id: NodeId,
  patch: Record<string, unknown>,
  opts?: { bypass?: boolean },
): void {
  stagePlacementPatch(c, id, patch, opts)?.();
}

/** Install a placement patch before reporting a related structural change. */
export function stagePlacementPatch(
  c: StoreCore,
  id: NodeId,
  patch: Record<string, unknown>,
  opts?: { bypass?: boolean },
): (() => void) | undefined {
  const node = c.nodes.get(id);
  if (!node?.membership) return undefined;
  const { parentId, placement } = node.membership;
  const { next, changes } = mergeFields(placement, patch);
  if (Object.keys(changes).length === 0) return undefined;
  const reportPending = stageMembershipReplacement(c, id, (s) => ({ ...s, placement: next }), opts);
  return () => {
    const live = c.nodes.get(id);
    if (live?.lifecycle === node.lifecycle && live.membership?.parentId === parentId) {
      const remaining = Object.fromEntries(
        Object.entries(changes).filter(([key, { to }]) => live.membership?.placement[key] === to),
      );
      if (Object.keys(remaining).length > 0) {
        c.store.events.emit('node.placementChanged', { id, changes: remaining });
      }
    }
    reportPending();
    scheduleNotify(c);
  };
}

export function setKind(c: StoreCore, id: NodeId, kind: NodeKind): void {
  const from = requireNode(c, id).kind;
  if (from === kind) return;
  const reportPending = stageNodeReplacement(c, id, (node) => ({ ...node, kind }));
  c.store.events.emit('node.kindChanged', { id, from, to: kind });
  reportPending();
  scheduleNotify(c);
}

export function setHints(c: StoreCore, id: NodeId, patch: NodeHintsPatch): void {
  const node = requireNode(c, id);
  const prev = (node.hints ?? {}) as Record<string, unknown>;
  const turn = Object.hasOwn(patch, 'turn') ? c.turning.get(id) : undefined;
  if (turn) writeTurn(c, id, undefined);
  const { next, changes } = mergeFields(prev, patch, (a, b) => stableHint(a) === stableHint(b));
  const changedFrame = Object.keys(changes).length > 0;
  const changedTurnFrame = Object.hasOwn(changes, 'turn');
  if (turn) {
    if (turn.committed === next.turn) delete changes.turn;
    else changes.turn = { from: turn.committed, to: next.turn };
  }
  const changedHints = Object.keys(changes).length > 0;
  if (!changedFrame && !changedHints) return;
  writeNode(c, id, { ...node, hints: next as NodeHints });
  const reportPending = stageDirty(c, id);
  if (changedHints) c.store.events.emit('node.hintsChanged', { id, changes });
  if (turn && changedTurnFrame && !Object.hasOwn(changes, 'turn')) {
    c.store.events.emit('turn.frame', { id });
  }
  reportPending();
  scheduleNotify(c);
}

export function setMeta(c: StoreCore, id: NodeId, patch: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = node.meta ?? {};
  const { next, changes } = mergeFields(prev, patch);
  if (Object.keys(changes).length === 0) return;
  const reportPending = stageNodeReplacement(c, id, (n) => ({ ...n, meta: next }));
  c.store.events.emit('node.metaChanged', { id, changes });
  reportPending();
  scheduleNotify(c);
}

export function setActivity(c: StoreCore, id: NodeId, value: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = node.activity ?? {};
  const changes = Object.fromEntries([
    ...Object.keys(prev)
      .filter((key) => !Object.hasOwn(value, key))
      .map((key) => [key, { from: prev[key], to: undefined }]),
    ...Object.entries(value)
      .filter(([key, next]) => !Object.hasOwn(prev, key) || prev[key] !== next)
      .map(([key, next]) => [
        key,
        { from: Object.hasOwn(prev, key) ? prev[key] : undefined, to: next },
      ]),
  ]);
  if (Object.keys(changes).length === 0) return;
  const nextActivity = Object.keys(value).length === 0 ? undefined : { ...value };
  const reportPending = stageNodeReplacement(c, id, (n) => {
    const next = { ...n };
    if (nextActivity === undefined) delete next.activity;
    else next.activity = nextActivity;
    return next;
  });
  c.store.events.emit('node.activityChanged', { id, changes });
  reportPending();
  trace('store', `activity: ${id} changed: ${Object.keys(changes).join(',')}`);
  scheduleNotify(c);
}

export function patchActivity(c: StoreCore, id: NodeId, patch: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = node.activity ?? {};
  const { next, changes } = mergeFields(prev, patch);
  if (Object.keys(changes).length === 0) return;
  const nextActivity = Object.keys(next).length === 0 ? undefined : next;
  const reportPending = stageNodeReplacement(c, id, (n) => {
    const out = { ...n };
    if (nextActivity === undefined) delete out.activity;
    else out.activity = nextActivity;
    return out;
  });
  c.store.events.emit('node.activityChanged', { id, changes });
  reportPending();
  trace('store', `activity: ${id} changed: ${Object.keys(changes).join(',')}`);
  scheduleNotify(c);
}

export function setLock(c: StoreCore, id: NodeId, input: boolean | LockSet): void {
  const node = requireNode(c, id);
  const from = node.lock ?? {};
  const to = resolveLock(node, input);
  if (sameLock(from, to)) return;
  const reportPending = stageNodeReplacement(c, id, (n) =>
    Object.keys(to).length === 0 ? omitLock(n) : { ...n, lock: to },
  );
  c.store.events.emit('node.lockChanged', { id, from: { ...from }, to: { ...to } });
  reportPending();
  trace('store', `setLock: ${id} → {${Object.keys(to).join(',')}}`);
  scheduleNotify(c);
}

function sameLock(a: LockSet, b: LockSet): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((k) => !a[k as LockAxis] === !b[k as LockAxis]);
}

function omitLock(n: Node): Node {
  const { lock: _lock, ...rest } = n;
  return rest;
}

/**
 * Drops grid's `placement.cell`. A move or reorder commits an index, and a
 * cell would override it, so a dragged celled child would otherwise not
 * move at all; across parents the cell also names a cell in the old grid.
 */
export function releaseCell(c: StoreCore, id: NodeId): void {
  const placement = c.nodes.get(id)?.membership?.placement;
  if (!placement || !('cell' in placement)) return;
  const { cell, ...rest } = placement;
  const reportPending = stageMembershipReplacement(c, id, (m) => ({ ...m, placement: rest }));
  c.store.events.emit('node.placementChanged', {
    id,
    changes: { cell: { from: cell, to: undefined } },
  });
  reportPending();
  trace('store', `move: ${id} released cell ${JSON.stringify(cell)}, flows from its index`);
}
