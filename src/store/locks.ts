import { runSynchronous } from '../errors.js';
import type { Node } from '../node.js';
import type { StoreCore, SynchronousCallback } from './core.js';

let suspended = new Set<StoreCore>();

export function withLocksSuspended<T>(c: StoreCore, fn: SynchronousCallback<T>): T {
  if (c.locksSuspended++ === 0) suspended.add(c);
  try {
    return runSynchronous('withLocksSuspended', fn);
  } finally {
    if (--c.locksSuspended === 0) suspended.delete(c);
  }
}

/** Suspend the callback's authority while calling any store's observers. */
export function withLocksEnforced<A, B, T>(run: (a: A, b: B) => T, a: A, b: B): T {
  if (!suspended.size) return run(a, b);
  const outer = suspended;
  const counts: number[] = [];
  for (const c of outer) {
    counts.push(c.locksSuspended);
    c.locksSuspended = 0;
  }
  suspended = new Set();
  try {
    return run(a, b);
  } finally {
    suspended = outer;
    let at = 0;
    for (const c of outer) c.locksSuspended = counts[at++]!;
  }
}

/** A prune only destroys the group. An unsplit also moves its child into the parent. */
export function coalescenceLocked(c: StoreCore, group: Node, parent?: Node): boolean {
  return (
    c.locksSuspended === 0 &&
    (group.lock?.destroy === true ||
      (parent !== undefined && (group.lock?.dragOut === true || parent.lock?.arrange === true)))
  );
}
