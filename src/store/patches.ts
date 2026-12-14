import { CapabilityMissingError, InvariantViolationError } from '../errors.js';
import { type LockAxis, type LockSet, resolveLock } from '../lock.js';
import type { MembershipCap, Node, NodeHints, NodeId } from '../node.js';
import { trace } from '../trace.js';
import {
  assertUnlocked,
  replaceMembership,
  replaceNode,
  requireNode,
  type StoreCore,
  scheduleNotify,
} from './core.js';
import type { MutateOptions } from './options.js';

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

export function patchPlacement(
  c: StoreCore,
  id: NodeId,
  patch: Record<string, unknown>,
  opts?: MutateOptions,
): void {
  const prev = assertPlacementPatch(c, id, patch, opts).placement;
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const next: Record<string, unknown> = { ...prev };
  for (const [k, v] of Object.entries(patch)) {
    const from = prev[k];
    if (v === undefined) {
      if (k in next) {
        delete next[k];
        changes[k] = { from, to: undefined };
      }
    } else if (from !== v) {
      next[k] = v;
      changes[k] = { from, to: v };
    }
  }
  if (Object.keys(changes).length === 0) return;
  replaceMembership(c, id, (s) => ({ ...s, placement: next }));
  c.store.events.emit('node.placementChanged', { id, changes });
  scheduleNotify(c);
}

export function setHints(c: StoreCore, id: NodeId, patch: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = (node.hints ?? {}) as Record<string, unknown>;
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const next: Record<string, unknown> = { ...prev };
  for (const [k, v] of Object.entries(patch)) {
    const from = prev[k];
    if (v === undefined) {
      if (k in next) {
        delete next[k];
        changes[k] = { from, to: undefined };
      }
    } else if (JSON.stringify(from) !== JSON.stringify(v)) {
      next[k] = v;
      changes[k] = { from, to: v };
    }
  }
  if (Object.keys(changes).length === 0) return;
  replaceNode(c, id, (n) => ({ ...n, hints: next as NodeHints }));
  c.store.events.emit('node.hintsChanged', { id, changes });
  scheduleNotify(c);
}

export function setMeta(c: StoreCore, id: NodeId, patch: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = node.meta ?? {};
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const next: Record<string, unknown> = { ...prev };
  for (const [k, v] of Object.entries(patch)) {
    const from = prev[k];
    if (v === undefined) {
      if (k in next) {
        delete next[k];
        changes[k] = { from, to: undefined };
      }
    } else if (from !== v) {
      next[k] = v;
      changes[k] = { from, to: v };
    }
  }
  if (Object.keys(changes).length === 0) return;
  replaceNode(c, id, (n) => ({ ...n, meta: next }));
  c.store.events.emit('node.metaChanged', { id, changes });
  scheduleNotify(c);
}

export function setActivity(c: StoreCore, id: NodeId, value: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = node.activity ?? {};
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of Object.keys(prev)) {
    if (!(k in value)) changes[k] = { from: prev[k], to: undefined };
  }
  for (const [k, v] of Object.entries(value)) {
    if (prev[k] !== v) changes[k] = { from: prev[k], to: v };
  }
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
  scheduleNotify(c);
}

export function patchActivity(c: StoreCore, id: NodeId, patch: Record<string, unknown>): void {
  const node = requireNode(c, id);
  const prev = node.activity ?? {};
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  const next: Record<string, unknown> = { ...prev };
  for (const [k, v] of Object.entries(patch)) {
    const from = prev[k];
    if (v === undefined) {
      if (k in next) {
        delete next[k];
        changes[k] = { from, to: undefined };
      }
    } else if (from !== v) {
      next[k] = v;
      changes[k] = { from, to: v };
    }
  }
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
  scheduleNotify(c);
}

export function setLock(c: StoreCore, id: NodeId, input: boolean | LockSet): void {
  const node = requireNode(c, id);
  const from = node.lock ?? {};
  const to = resolveLock(node, input);
  if (sameLock(from, to)) return;
  replaceNode(c, id, (n) => (Object.keys(to).length === 0 ? omitLock(n) : { ...n, lock: to }));
  c.store.events.emit('node.lockChanged', { id, from: { ...from }, to: { ...to } });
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
