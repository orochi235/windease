import { CapabilityMissingError, InvariantViolationError } from '../errors.js';
import { type LockAxis, type LockSet, resolveLock } from '../lock.js';
import type { MembershipCap, Node, NodeHints, NodeHintsPatch, NodeId, NodeKind } from '../node.js';
import { trace } from '../trace.js';
import {
  assertUnlocked,
  replaceMembership,
  replaceNode,
  requireNode,
  type StoreCore,
} from './core.js';
import { emitPlacementChanged } from './events.js';
import type { MutateOptions } from './options.js';
import { markDirty } from './transaction.js';
import { writeNode, writeTurn } from './write.js';

/** Resizing in pixels, grid cells, fractional shares, or by filling the available room. */
export const RESIZE_PLACEMENT_KEYS = ['size', 'span', 'share', 'fill'] as const;
const [sizeKey, spanKey, shareKey, fillKey] = RESIZE_PLACEMENT_KEYS;

export function isResizePatch(patch: Readonly<Record<string, unknown>>): boolean {
  return sizeKey in patch || spanKey in patch || shareKey in patch || fillKey in patch;
}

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
  if (isResizePatch(patch)) {
    assertUnlocked(c, id, 'resize', 'patchPlacement', opts);
  }
  assertUnpinnedPlacementPatch(id, patch);
  return node.membership;
}

/** Reject writes to pin bookkeeping, including writes in trial projections. */
export function assertUnpinnedPlacementPatch(
  id: NodeId,
  patch: Readonly<Record<string, unknown>>,
): void {
  // Unlike `size`, a direct `pinned` write can't be lock-gated and allowed through:
  // it skips the bounds check and displacement routing, desyncing it from childOrder.
  if ('pinned' in patch) {
    throw new InvariantViolationError(
      'pinned-reserved',
      `patchPlacement cannot write 'pinned' directly on ${id}; use setPinned/unpin`,
      { id },
    );
  }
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

/** Finish a prevalidated structural edit. Returns whether it changed anything. */
export function applyPlacementPatch(
  c: StoreCore,
  id: NodeId,
  patch: Record<string, unknown>,
  opts?: { bypass?: boolean },
): boolean {
  const membership = c.nodes.get(id)?.membership;
  if (!membership) return false;
  const { next, changes } = mergeFields(membership.placement, patch);
  if (Object.keys(changes).length === 0) return false;
  replaceMembership(c, id, (s) => ({ ...s, placement: next }), opts);
  emitPlacementChanged(c.store.events, { id, changes }, membership.placement);
  return true;
}

export function setKind(c: StoreCore, id: NodeId, kind: NodeKind): void {
  const node = requireNode(c, id);
  const from = node.kind;
  if (from === kind) return;
  replaceNode(c, id, (node) => ({ ...node, kind }));
  c.store.events.emit('node.kindChanged', { id, from, to: kind });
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
  c.captureRecentTab(node);
  writeNode(c, id, { ...node, hints: next as NodeHints });
  markDirty(c, id);
  if (changedHints) c.store.events.emit('node.hintsChanged', { id, changes });
  if (turn && changedTurnFrame && !Object.hasOwn(changes, 'turn')) {
    c.store.events.emit('turn.frame', { id });
  }
}

export function setMeta(c: StoreCore, id: NodeId, patch: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = node.meta ?? {};
  const { next, changes } = mergeFields(prev, patch);
  if (Object.keys(changes).length === 0) return;
  replaceNode(c, id, (n) => ({ ...n, meta: next }));
  c.store.events.emit('node.metaChanged', { id, changes });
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
  replaceNode(c, id, (n) => {
    const next = { ...n };
    if (nextActivity === undefined) delete next.activity;
    else next.activity = nextActivity;
    return next;
  });
  c.store.events.emit('node.activityChanged', { id, changes });
  trace('store', `activity: ${id} changed: ${Object.keys(changes).join(',')}`);
}

export function patchActivity(c: StoreCore, id: NodeId, patch: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = node.activity ?? {};
  const { next, changes } = mergeFields(prev, patch);
  if (Object.keys(changes).length === 0) return;
  const nextActivity = Object.keys(next).length === 0 ? undefined : next;
  replaceNode(c, id, (n) => {
    const out = { ...n };
    if (nextActivity === undefined) delete out.activity;
    else out.activity = nextActivity;
    return out;
  });
  c.store.events.emit('node.activityChanged', { id, changes });
  trace('store', `activity: ${id} changed: ${Object.keys(changes).join(',')}`);
}

export function setLock(c: StoreCore, id: NodeId, input: boolean | LockSet): void {
  const node = requireNode(c, id);
  const from = node.lock ?? {};
  const to = resolveLock(node, input);
  if (sameLock(from, to)) return;
  replaceNode(c, id, (n) => (Object.keys(to).length === 0 ? omitLock(n) : { ...n, lock: to }));
  c.store.events.emit('node.lockChanged', { id, from: { ...from }, to: { ...to } });
  trace('store', `setLock: ${id} → {${Object.keys(to).join(',')}}`);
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
 * Patch the placement of a child that moved, as one change. `releasesCell` drops grid's
 * `placement.cell` unless `arrival` names one: a move or reorder commits an index, and a
 * cell would override it, so a dragged celled child would otherwise not move at all;
 * across parents the cell also names a cell in the old grid.
 */
export function applyArrival(
  c: StoreCore,
  id: NodeId,
  arrival: Record<string, unknown> | undefined,
  releasesCell: boolean,
): boolean {
  const placement = c.nodes.get(id)?.membership?.placement;
  const releases =
    releasesCell &&
    placement !== undefined &&
    'cell' in placement &&
    !(arrival && 'cell' in arrival);
  const patch = releases ? { ...arrival, cell: undefined } : arrival;
  if (!patch) return false;
  if (releases) {
    const cell = JSON.stringify(placement.cell);
    trace('store', `move: ${id} released cell ${cell}, flows from its index`);
  }
  return applyPlacementPatch(c, id, patch);
}
