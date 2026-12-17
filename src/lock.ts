import type { Node, NodeId } from './node.js';
import type { Store } from './store/index.js';

/**
 * One restrictable operation. Which axes apply to a node follows from its
 * capabilities: `move` needs `membership`, `accept`/`dragOut` need `container`,
 * and `resize`/`destroy`/`arrange`/`hide` always apply. On a root, `resize`
 * freezes the workspace seams beside it.
 */
export type LockAxis = 'move' | 'resize' | 'destroy' | 'accept' | 'dragOut' | 'arrange' | 'hide';

/**
 * The axes locked on a node. Absent and `false` both mean unlocked. Enforced
 * by the store, which throws `LockedError` — not merely a UI hint.
 */
export type LockSet = Partial<Record<LockAxis, boolean>>;

const MEMBERSHIP_AXES = ['move'] as const;
const CONTAINER_AXES = ['accept', 'dragOut'] as const;
// `arrange` governs whether this node's children may be rearranged — including
// whether it may acquire any. Gating it on an existing container would make it
// bind everywhere except on `ensureContainer`, the one call it has to stop.
const ALWAYS_AXES = ['resize', 'destroy', 'arrange', 'hide'] as const;
const ALL_LOCKS: Readonly<LockSet> = Object.fromEntries(
  [...MEMBERSHIP_AXES, ...CONTAINER_AXES, ...ALWAYS_AXES]
    .filter((axis) => axis !== 'hide')
    .map((axis) => [axis, true]),
);

/** Apply a partial lock override without dropping the implicit axes of a boolean lock. */
export function mergeLockSet(base: boolean | LockSet, patch: LockSet): LockSet {
  const inherited = base === true ? ALL_LOCKS : base === false ? {} : base;
  return { ...inherited, ...patch };
}

/** Axes meaningful for this node, decided by which capabilities it carries. */
export function supportedAxes(node: Node): ReadonlySet<LockAxis> {
  const axes = new Set<LockAxis>(ALWAYS_AXES);
  if (node.membership) for (const a of MEMBERSHIP_AXES) axes.add(a);
  if (node.container) for (const a of CONTAINER_AXES) axes.add(a);
  return axes;
}

/**
 * Unsupported axes are dropped rather than rejected, so a host can pass `true`
 * without branching on node shape. `true` leaves out `hide`, which has to be
 * named: a pane frozen in place is still one a View menu shows and hides.
 */
export function resolveLock(node: Node, input: boolean | LockSet): LockSet {
  const supported = supportedAxes(node);
  const out: LockSet = {};
  if (input === true) {
    for (const axis of supported) if (ALL_LOCKS[axis]) out[axis] = true;
    return out;
  }
  if (input === false) return out;
  for (const [key, value] of Object.entries(input)) {
    const axis = key as LockAxis;
    if (value === true && supported.has(axis)) out[axis] = true;
  }
  return out;
}

/**
 * The first node in `id`'s subtree — `id` itself included — carrying
 * `lock.destroy`, or null when nothing does. Returns the blocker rather than a
 * boolean so a refusal can name which descendant refused.
 *
 * Reads through `store.isLocked`, so `withLocksSuspended` clears it: `unsplit`
 * and `hydrate` both destroy subtrees under suspension and must not be stopped
 * by a lock they already decided to ignore.
 */
export function destroyBlockedBy(
  store: Pick<Store, 'getNodeTruth' | 'isLocked'>,
  id: NodeId,
): NodeId | null {
  // Truth: under a throttle the published tree can lack a child registered this tick.
  const pending = [id];
  while (pending.length > 0) {
    const current = pending.pop()!;
    const node = store.getNodeTruth(current);
    if (!node) continue;
    if (store.isLocked(current, 'destroy')) return current;
    const children = node.container?.childOrder ?? [];
    for (let i = children.length - 1; i >= 0; i--) pending.push(children[i]!);
  }
  return null;
}
