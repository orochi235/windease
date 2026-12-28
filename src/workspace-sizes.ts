import type { NodeId } from './node.js';

/** Below this many pixels a size has nothing left to give or take. */
const TINY = 1e-6;
/** How far two measured extents may differ and still count as the same. */
const MEASURED = 0.5;

export interface GroupMember {
  id: NodeId;
  /** The root's own measured extent. */
  measured: number;
  after: boolean;
  /** Where the root lies across the axis. */
  start: number;
  end: number;
}

/** The sized roots around one flexible root, whose extents share its room.
 *  Roots of one column lie on the same side of it and are stacked across the
 *  axis, so they take the room of the widest once. */
export interface SharedGroup {
  flexible: NodeId;
  axis: 'x' | 'y';
  /** What the flexible root and every column hold between them. */
  total: number;
  columns: GroupMember[][];
  /** What the columns may hold together: the flexible root's ceiling asks for
   *  `least` of them, and its floor leaves them `most`. */
  least: number;
  most: number;
}

/** A root with a saved size, and what limits it by itself. */
export interface SizedRoot {
  /** The saved size, held within `min` and `max`. */
  size: number;
  min: number;
  max: number;
  /** Holds its size while an unlocked root can give or take the room. */
  locked: boolean;
}

type Sizes = Map<NodeId, number>;

/** One group's answer, and how far its columns had to go for it. */
interface Fit {
  group: SharedGroup;
  sizes: Sizes;
  /** Which columns had to move: the higher, the more had already run out. */
  tier: number;
  strain: number;
}

/** The extent a column will be drawn at, optionally without one of its roots.
 *  A root without a saved size holds the extent it measured, unless it is no
 *  wider than a saved root beside it and so may only be stretched to that. */
export function columnExtent(
  column: readonly GroupMember[],
  drawn: ReadonlyMap<NodeId, number>,
  without?: NodeId,
): number {
  let extent = unsavedExtent(column, drawn, without);
  for (const { id } of column) {
    if (id !== without) extent = Math.max(extent, drawn.get(id) ?? 0);
  }
  return extent;
}

function unsavedExtent(
  column: readonly GroupMember[],
  drawn: ReadonlyMap<NodeId, number>,
  without?: NodeId,
): number {
  let widestSaved = 0;
  for (const { id, measured } of column)
    if (drawn.has(id)) widestSaved = Math.max(widestSaved, measured + MEASURED);
  let extent = 0;
  for (const { id, measured } of column) {
    if (id !== without && !drawn.has(id) && measured > widestSaved)
      extent = Math.max(extent, measured);
  }
  return extent;
}

function heldBy(group: SharedGroup, sizes: Sizes): number {
  let sum = 0;
  for (const column of group.columns) sum += columnExtent(column, sizes);
  return sum;
}

/**
 * The size every saved root of one axis is drawn at: its saved size, scaled
 * down where a flexible root would lose its floor, then raised where one would
 * pass its ceiling. A raise never takes a floor back, so the floor wins where
 * both can't be met.
 *
 * Each pass settles the group under the most strain, and the others work
 * around the sizes it reached. A root in two groups so counts at one size in
 * both, no group moves its roots further than it must, and the order the
 * seams are declared in decides nothing.
 */
export function solveSizes(
  groups: readonly SharedGroup[],
  roots: ReadonlyMap<NodeId, SizedRoot>,
): ReadonlyMap<NodeId, number> {
  const saved: Sizes = new Map();
  for (const [id, { size }] of roots) saved.set(id, size);
  const ordered = [...groups].sort((a, b) =>
    a.flexible < b.flexible ? -1 : a.flexible > b.flexible ? 1 : 0,
  );
  const floored = settle(ordered, saved, (group, sizes) => shrink(group, sizes, saved, roots));
  return settle(ordered, floored, (group, sizes) => raise(group, sizes, floored, roots, ordered));
}

function settle(
  groups: readonly SharedGroup[],
  start: Sizes,
  attempt: (group: SharedGroup, sizes: Sizes) => Fit | undefined,
): Sizes {
  let sizes = start;
  let pending = groups;
  while (pending.length > 0) {
    let most: Fit | undefined;
    const unmet: SharedGroup[] = [];
    for (const group of pending) {
      const next = attempt(group, sizes);
      if (!next) continue;
      unmet.push(group);
      if (!most || next.tier > most.tier || (next.tier === most.tier && next.strain > most.strain))
        most = next;
    }
    if (!most) break;
    const { group } = most;
    sizes = most.sizes;
    pending = unmet.filter((other) => other !== group);
  }
  return sizes;
}

/** The most steps a fit can take: each ends with a root, a column or a group at a limit. */
const stepsFor = (roots: ReadonlyMap<NodeId, SizedRoot>, groups: number) =>
  4 * (roots.size + groups + 1);

/** `sizes` with the group's columns scaled down in proportion until its
 *  flexible root has its floor. Unlocked roots go first. */
function shrink(
  group: SharedGroup,
  sizes: Sizes,
  saved: Sizes,
  roots: ReadonlyMap<NodeId, SizedRoot>,
): Fit | undefined {
  if (heldBy(group, sizes) - group.most <= TINY) return undefined;
  const out = new Map(sizes);
  let tier = 0;
  let strain = 0;
  for (const locked of [false, true]) {
    for (let step = stepsFor(roots, 1); step > 0; step--) {
      const over = heldBy(group, out) - group.most;
      if (over <= TINY) break;
      let level = 0;
      let below = 0;
      let weights = 0;
      let lead: { column: GroupMember[]; weight: number; floor: number }[] = [];
      for (const column of group.columns) {
        const extent = columnExtent(column, out);
        const weight = columnExtent(column, saved);
        let floor = unsavedExtent(column, out);
        for (const { id } of column) {
          const root = roots.get(id);
          if (root) floor = Math.max(floor, root.locked && !locked ? out.get(id)! : root.min);
        }
        if (extent - floor <= TINY) continue;
        const at = extent / weight;
        if (at > level + TINY) {
          below = level;
          level = at;
          weights = 0;
          lead = [];
        } else if (at < level - TINY) {
          below = Math.max(below, at);
          continue;
        }
        weights += weight;
        lead.push({ column, weight, floor });
      }
      if (lead.length === 0) break;
      let to = Math.max(below, level - over / weights);
      for (const { weight, floor } of lead) to = Math.max(to, floor / weight);
      for (const { column, weight } of lead) {
        for (const { id } of column) {
          const size = out.get(id);
          if (size !== undefined) out.set(id, Math.min(size, to * weight));
        }
      }
      tier = locked ? 1 : 0;
      strain = 1 - to;
    }
  }
  return { group, sizes: out, tier, strain };
}

/** `sizes` with the group's columns raised in proportion until its flexible
 *  root is within its ceiling, as far as every group sharing a root has room.
 *  Columns of no extent have no proportion to keep, so they split what the
 *  others can't take evenly. Unlocked roots go first. */
function raise(
  group: SharedGroup,
  sizes: Sizes,
  base: Sizes,
  roots: ReadonlyMap<NodeId, SizedRoot>,
  groups: readonly SharedGroup[],
): Fit | undefined {
  const least = Math.min(group.least, group.most);
  if (least - heldBy(group, sizes) <= TINY) return undefined;
  const out = new Map(sizes);
  const others = groups.filter((other) => other !== group);
  let tier = 0;
  let strain = 0;
  [false, true].forEach((locked, late) => {
    [false, true].forEach((empty, second) => {
      for (let step = stepsFor(roots, groups.length); step > 0; step--) {
        const need = least - heldBy(group, out);
        if (need <= TINY) return;
        let level = Number.POSITIVE_INFINITY;
        let above = Number.POSITIVE_INFINITY;
        let lead: Riser[] = [];
        for (const column of group.columns) {
          const share = columnExtent(column, base);
          if (share <= TINY !== empty) continue;
          const riser = riserOf(column, empty ? 1 : share, out, roots, others, locked);
          if (!riser) continue;
          const at = riser.extent / riser.weight;
          if (at < level - TINY) {
            above = level;
            level = at;
            lead = [];
          } else if (at > level + TINY) {
            above = Math.min(above, at);
            continue;
          }
          lead.push(riser);
        }
        if (lead.length === 0) break;
        const by = Math.min(
          above - level,
          need / lead.reduce((sum, { weight }) => sum + weight, 0),
          ...lead.map(({ extent, weight, reach }) => (reach - extent) / weight),
          ...others.map((other) => roomFor(other, lead, out)),
        );
        for (const { ids, extent, weight } of lead)
          for (const id of ids) out.set(id, extent + by * weight);
        tier = 2 * late + second;
        strain = level + by;
      }
    });
  });
  // A root the column's widest overtook has nothing to hold back.
  for (const column of group.columns) {
    const extent = columnExtent(column, out);
    for (const { id } of column) {
      const size = out.get(id);
      if (size !== undefined && size < extent - TINY) out.set(id, sizes.get(id)!);
    }
  }
  return { group, sizes: out, tier, strain };
}

/** The roots that carry a column wider: the widest with room for it. */
interface Riser {
  ids: NodeId[];
  extent: number;
  weight: number;
  reach: number;
}

function riserOf(
  column: readonly GroupMember[],
  weight: number,
  sizes: Sizes,
  roots: ReadonlyMap<NodeId, SizedRoot>,
  others: readonly SharedGroup[],
  locked: boolean,
): Riser | undefined {
  const extent = columnExtent(column, sizes);
  let widest = -1;
  let out: Riser | undefined;
  for (const { id } of column) {
    const root = roots.get(id);
    if (!root || root.locked !== locked) continue;
    const size = sizes.get(id)!;
    if (size < widest - TINY) continue;
    const reach = reachOf(id, root, sizes, others);
    if (reach - extent <= TINY) continue;
    if (out && size <= widest + TINY) {
      out.ids.push(id);
      out.reach = Math.min(out.reach, reach);
    } else out = { ids: [id], extent, weight, reach };
    widest = size;
  }
  return out;
}

/** How wide a root can get alone, within its own limit and its other groups'. */
function reachOf(
  id: NodeId,
  { max }: SizedRoot,
  sizes: Sizes,
  others: readonly SharedGroup[],
): number {
  let reach = max;
  for (const other of others) {
    const column = other.columns.find((members) => members.some((member) => member.id === id));
    if (column)
      reach = Math.min(reach, other.most - heldBy(other, sizes) + columnExtent(column, sizes));
  }
  return reach;
}

/** How far the risers can go together before `other` has no room for them, or
 *  one of them starts to widen a column there it was narrower than. */
function roomFor(other: SharedGroup, risers: readonly Riser[], sizes: Sizes): number {
  let room = Number.POSITIVE_INFINITY;
  let rate = 0;
  for (const column of other.columns) {
    const extent = columnExtent(column, sizes);
    let widening = 0;
    for (const riser of risers) {
      if (!column.some(({ id }) => riser.ids.includes(id))) continue;
      const under = extent - riser.extent;
      if (under > TINY) room = Math.min(room, under / riser.weight);
      else widening = Math.max(widening, riser.weight);
    }
    rate += widening;
  }
  return rate > 0 ? Math.min(room, Math.max(0, other.most - heldBy(other, sizes)) / rate) : room;
}
