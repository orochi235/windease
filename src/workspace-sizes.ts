import type { NodeId } from './node.js';
import { fitCeilings } from './workspace-ceilings.js';

/** Below this many pixels a size has nothing left to give or take. */
const TINY = 1e-6;

export interface GroupMember {
  id: NodeId;
  /** The root's own measured extent. */
  measured: number;
  outside: number;
  after: boolean;
  /** Where the root lies across the axis. */
  start: number;
  end: number;
  /** Where the root’s margin box starts along the resize axis. */
  along: number;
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
  savedAtZero: boolean;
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

/** The widest root in a column. An unsaved root holds its measured CSS size. */
export function columnExtent(
  column: readonly GroupMember[],
  drawn: ReadonlyMap<NodeId, number>,
  without?: NodeId,
): number {
  let extent = 0;
  for (const { id, measured, outside } of column) {
    if (id !== without) extent = Math.max(extent, (drawn.get(id) ?? measured) + outside);
  }
  return extent;
}

function unsavedExtent(column: readonly GroupMember[], drawn: ReadonlyMap<NodeId, number>): number {
  let extent = 0;
  for (const { id, measured, outside } of column) {
    if (!drawn.has(id)) extent = Math.max(extent, measured + outside);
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
 * Floors only shrink roots, so each pass can settle one group without undoing
 * another. Ceilings can trade room between groups and are checked together.
 */
export function solveSizes(
  groups: readonly SharedGroup[],
  roots: ReadonlyMap<NodeId, SizedRoot>,
): ReadonlyMap<NodeId, number> {
  if (groups.length <= 1) return solveConnectedSizes(groups, roots);

  // Only a movable saved root carries a constraint between rows.
  const byRoot = new Map<NodeId, SharedGroup[]>();
  for (const group of groups) {
    for (const column of group.columns) {
      for (const { id } of column) {
        const root = roots.get(id);
        if (!root || root.max - root.min <= TINY) continue;
        const peers = byRoot.get(id);
        if (peers) peers.push(group);
        else byRoot.set(id, [group]);
      }
    }
  }
  const drawn: Sizes = new Map();
  for (const [id, { size }] of roots) drawn.set(id, size);
  const seen = new Set<SharedGroup>();
  for (const group of groups) {
    if (seen.has(group)) continue;
    const rows = [group];
    const members = new Map<NodeId, SizedRoot>();
    seen.add(group);
    for (const row of rows) {
      for (const column of row.columns) {
        for (const { id } of column) {
          const root = roots.get(id);
          if (!root || members.has(id)) continue;
          members.set(id, root);
          const peers = byRoot.get(id);
          if (!peers) continue;
          for (const peer of peers) {
            if (seen.has(peer)) continue;
            seen.add(peer);
            rows.push(peer);
          }
        }
      }
    }
    if (rows.length === groups.length) return solveConnectedSizes(rows, roots);
    for (const [id, size] of solveConnectedSizes(rows, members)) drawn.set(id, size);
  }
  return drawn;
}

function solveConnectedSizes(
  groups: readonly SharedGroup[],
  roots: ReadonlyMap<NodeId, SizedRoot>,
): Sizes {
  const saved: Sizes = new Map();
  for (const [id, { size }] of roots) saved.set(id, size);
  const ordered =
    groups.length <= 1
      ? groups
      : [...groups].sort((a, b) =>
          a.flexible < b.flexible ? -1 : a.flexible > b.flexible ? 1 : 0,
        );
  const floored = settle(ordered, saved, (group, sizes) => shrink(group, sizes, saved, roots));
  // Try the proportional split first. It is sufficient for a single row, and
  // for shared rows when the result already fits without moving lower tiers.
  const proposed = settle(ordered, floored, (group, sizes) =>
    raise(group, sizes, floored, roots, ordered.length === 1),
  );
  if (
    ordered.length === 1 ||
    ordered.every((group) => {
      const held = heldBy(group, proposed);
      return (
        held + TINY >= Math.min(group.least, group.most) &&
        held <= Math.max(group.most, heldBy(group, floored)) + TINY
      );
    })
  )
    return proposed;

  return fitCeilings(
    ordered.map((group) => {
      const held = heldBy(group, floored);
      return {
        columns: group.columns,
        budget: Math.max(group.most, held),
        target: Math.max(0, Math.min(group.least, group.most)),
        held,
      };
    }),
    roots,
    floored,
  );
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
        for (const { id, outside } of column) {
          const root = roots.get(id);
          if (root)
            floor = Math.max(floor, (root.locked && !locked ? out.get(id)! : root.min) + outside);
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
        for (const { id, outside } of column) {
          const size = out.get(id);
          if (size !== undefined) out.set(id, Math.min(size, to * weight - outside));
        }
      }
      tier = locked ? 1 : 0;
      strain = 1 - to;
    }
  }
  return { group, sizes: out, tier, strain };
}

/** `sizes` with the group's columns raised in proportion until its flexible
 *  root is within its ceiling. This only proposes a split; the caller checks
 *  its effect on every row. Columns of no extent have no proportion to keep, so they split what the
 *  others can't take evenly. Unlocked roots go first. */
function raise(
  group: SharedGroup,
  sizes: Sizes,
  base: Sizes,
  roots: ReadonlyMap<NodeId, SizedRoot>,
  allTiers: boolean,
): Fit | undefined {
  const least = Math.min(group.least, group.most);
  if (least - heldBy(group, sizes) <= TINY) return undefined;
  const out = new Map(sizes);
  let strain = 0;
  for (const locked of allTiers ? [false, true] : [false]) {
    for (const empty of allTiers ? [false, true] : [false]) {
      for (let step = stepsFor(roots, 1); step > 0; step--) {
        const need = least - heldBy(group, out);
        if (need <= TINY) break;
        let level = Number.POSITIVE_INFINITY;
        let above = Number.POSITIVE_INFINITY;
        let lead: Riser[] = [];
        for (const column of group.columns) {
          const share = columnExtent(column, base);
          const riser = riserOf(column, share > TINY ? share : 1, out, roots, locked, empty);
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
        );
        strain = Math.max(strain, level + by);
        for (const { members, extent, weight } of lead)
          for (const { id, outside } of members) out.set(id, extent + by * weight - outside);
      }
    }
  }
  // A root the column's widest overtook has nothing to hold back.
  for (const column of group.columns) {
    const extent = columnExtent(column, out);
    for (const { id, outside } of column) {
      const size = out.get(id);
      if (size !== undefined && size + outside < extent - TINY) out.set(id, sizes.get(id)!);
    }
  }
  return strain > 0 ? { group, sizes: out, tier: 0, strain } : undefined;
}

/** The roots that carry a column wider: the widest with room for it. */
interface Riser {
  members: GroupMember[];
  extent: number;
  weight: number;
  reach: number;
}

function riserOf(
  column: readonly GroupMember[],
  weight: number,
  sizes: Sizes,
  roots: ReadonlyMap<NodeId, SizedRoot>,
  locked: boolean,
  empty: boolean,
): Riser | undefined {
  const extent = columnExtent(column, sizes);
  let widest = Number.NEGATIVE_INFINITY;
  let out: Riser | undefined;
  for (const member of column) {
    const { id, outside } = member;
    const root = roots.get(id);
    if (!root || root.locked !== locked || root.savedAtZero !== empty) continue;
    const size = sizes.get(id)! + outside;
    if (size < widest - TINY) continue;
    const reach = root.max + outside;
    if (reach - extent <= TINY) continue;
    if (out && size <= widest + TINY) {
      out.members.push(member);
      out.reach = Math.min(out.reach, reach);
    } else out = { members: [member], extent, weight, reach };
    widest = size;
  }
  return out;
}
