import { InvariantViolationError } from './errors.js';
import type { NodeId } from './node.js';

/** Reports a child's held index, or `null` when it isn't pinned. */
export type PinnedIndexOf = (id: NodeId) => number | null;

/** The slots the pinned children of `order` hold: each one's place in it. */
export function heldSlots(
  order: readonly NodeId[],
  isPinned: (id: NodeId) => boolean,
): PinnedIndexOf {
  const slots = new Map<NodeId, number>();
  for (const [index, id] of order.entries()) if (isPinned(id)) slots.set(id, index);
  return (id) => slots.get(id) ?? null;
}

/** A change to a container's children, as whoever asks for it states it. */
export type Arrangement =
  /** These leave. */
  | { readonly remove: ReadonlySet<NodeId> }
  /** One or more children join at the end. */
  | { readonly append: NodeId | readonly NodeId[] }
  /** These land together at `at`, whether or not they were children already. `vacating` is about
   *  to leave: it goes last, where it takes neither an insertion slot nor a held one. */
  | { readonly run: readonly NodeId[]; readonly at: number; readonly vacating?: NodeId | undefined }
  /** The whole list, arranged on purpose: pins follow their children. */
  | { readonly exact: readonly NodeId[] }
  /** `replacement`, a child already, takes the place of one that has left: its held `slot`, or the
   *  place after `predecessors`. */
  | {
      readonly replacement: NodeId;
      readonly predecessors: readonly NodeId[];
      readonly slot: number | null;
    };

/** `before` once `change` is made, with every other pinned child kept in its slot where it fits. */
export function arrangeOrder(
  before: readonly NodeId[],
  change: Arrangement,
  isPinned: (id: NodeId) => boolean,
): NodeId[] {
  if ('append' in change) {
    const { append } = change;
    return typeof append === 'string' ? [...before, append] : [...before, ...append];
  }
  if ('exact' in change) return [...change.exact];
  const slotOf = heldSlots(before, isPinned);
  if ('remove' in change) {
    return preservePinsAfterRemoval(
      before.filter((id) => !change.remove.has(id)),
      slotOf,
    );
  }
  if ('replacement' in change) {
    const { replacement, predecessors, slot } = change;
    return placeReplacementInSlot(before, replacement, predecessors, slot, slotOf);
  }
  const { run, at, vacating } = change;
  const moving = new Set(run);
  const staying = before.filter((id) => id !== vacating && !moving.has(id));
  const order = placeRunRespectingPins([...staying, ...run], run, at, slotOf);
  if (vacating !== undefined && before.includes(vacating)) order.push(vacating);
  return order;
}

/**
 * Rebuild `order` with `movingId` placed at (or as near as possible after)
 * `desired`, honoring the held indices of every *other* pinned child. A pinned
 * node holds its slot against third parties but yields when it is itself the
 * node being reordered. `movingId` must already be a member of `order` —
 * inserting a new child is the caller's job (splice it in first).
 */
export function placeRespectingPins(
  order: readonly NodeId[],
  movingId: NodeId,
  desired: number,
  pinnedIndexOf: PinnedIndexOf,
): NodeId[] {
  if (!order.includes(movingId)) {
    throw new InvariantViolationError(
      'pin-nonmember',
      `cannot place ${movingId}: not a member of order (length ${order.length})`,
      { movingId, length: order.length },
    );
  }
  return placeRunRespectingPins(order, [movingId], desired, pinnedIndexOf);
}

/**
 * The `placeRespectingPins` rule for a whole run: `movingIds` land on
 * consecutive free slots starting at or after `desired` when possible. An
 * earlier consecutive run wins over splitting the moving nodes around a pin. Every id must already be a member of `order`.
 */
export function placeRunRespectingPins(
  order: readonly NodeId[],
  movingIds: readonly NodeId[],
  desired: number,
  pinnedIndexOf: PinnedIndexOf,
): NodeId[] {
  const n = order.length;
  const moving = new Set(movingIds);
  for (const id of moving) {
    if (!order.includes(id)) {
      throw new InvariantViolationError(
        'pin-nonmember',
        `cannot place ${id}: not a member of order (length ${n})`,
        { movingId: id, length: n },
      );
    }
  }

  const held = new Map<number, NodeId>();
  for (const cid of order) {
    if (moving.has(cid)) continue;
    const pin = pinnedIndexOf(cid);
    if (pin === null) continue;
    const slot = Math.min(Math.max(pin, 0), n - 1);
    if (!held.has(slot)) held.set(slot, cid);
  }

  const heldIds = new Set(held.values());
  const free: number[] = [];
  for (let i = 0; i < n; i++) if (!held.has(i)) free.push(i);

  const run = movingIds.filter((id, i) => movingIds.indexOf(id) === i);
  const target = Math.min(Math.max(desired, 0), Math.max(n - 1, 0));
  const lastStart = free.length - run.length;
  let start = free.findIndex((slot, index) => {
    const end = free[index + run.length - 1];
    return slot >= target && end !== undefined && end === slot + run.length - 1;
  });
  if (start < 0 && run.length > 1) {
    for (let index = lastStart; index >= 0; index -= 1) {
      if (free[index + run.length - 1] === free[index]! + run.length - 1) {
        start = index;
        break;
      }
    }
  }
  if (start < 0) {
    start = free.findIndex((slot) => slot >= target);
    start = start < 0 ? lastStart : Math.min(start, lastStart);
  }
  const runSlots = free.slice(start, start + run.length);

  const rest = order.filter((c) => !moving.has(c) && !heldIds.has(c));
  const result = new Array<NodeId | undefined>(n);
  for (const [i, cid] of held) result[i] = cid;
  for (const [k, slot] of runSlots.entries()) result[slot] = run[k];

  let r = 0;
  for (let i = 0; i < n; i++) {
    if (result[i] === undefined) result[i] = rest[r++];
  }
  return result as NodeId[];
}

/** Keep surviving pins in their slots when possible, preserving their relative order. */
export function preservePinsAfterRemoval(order: NodeId[], pinnedIndexOf: PinnedIndexOf): NodeId[] {
  const pinned = order.flatMap((id) => {
    const index = pinnedIndexOf(id);
    return index === null ? [] : [{ id, index }];
  });
  if (pinned.length === 0) return order;
  const positions = new Map(
    pinned.map(({ id, index }, at) => [id, Math.min(index, order.length - pinned.length + at)]),
  );
  return placeRunRespectingPins(order, [], 0, (id) => positions.get(id) ?? null);
}

/** Place a replacement without changing the order of held or unpinned siblings. */
export function placeReplacementInSlot(
  order: readonly NodeId[],
  replacement: NodeId,
  predecessors: readonly NodeId[],
  inheritedPin: number | null,
  pinnedIndexOf: PinnedIndexOf,
): NodeId[] {
  const pinned = new Map<NodeId, number>();
  for (const id of order) {
    if (id === replacement) continue;
    const index = pinnedIndexOf(id);
    if (index !== null) pinned.set(id, index);
  }
  if (inheritedPin === null) {
    const residents = new Set(order);
    const held = new Set(pinned.values());
    const free = order.map((_, index) => index).filter((index) => !held.has(index));
    const rank = predecessors.filter((id) => residents.has(id) && !pinned.has(id)).length;
    return placeRespectingPins(
      order,
      replacement,
      free[rank] ?? order.length - 1,
      (id) => pinned.get(id) ?? null,
    );
  }

  // Reserve the inherited slot first. Fit incumbent pins into the remaining
  // indices in their existing order, shifting a collision with its neighbors.
  const slot = Math.min(inheritedPin, order.length - 1);
  const free = order.map((_, index) => index).filter((index) => index !== slot);
  let previous = -1;
  let offset = 0;
  for (const [id, index] of pinned) {
    const desired = index < slot ? index : index - 1;
    const at = Math.min(Math.max(desired, previous + 1), free.length - pinned.size + offset);
    pinned.set(id, free[at]!);
    previous = at;
    offset++;
  }
  pinned.set(replacement, slot);
  return placeRunRespectingPins(order, [], 0, (id) => pinned.get(id) ?? null);
}
