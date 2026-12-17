import type { Node, NodeId } from '../../node.js';
import type { DirtyEntry, PublisherState } from './state.js';

/** Full intended orders in published containers with withheld children. */
export const withheldOrders = new WeakMap<Node, readonly NodeId[]>();
const orderMembers = new WeakMap<readonly NodeId[], Set<NodeId>>();

function containsChild(order: readonly NodeId[] | undefined, id: NodeId): boolean {
  if (!order) return false;
  let members = orderMembers.get(order);
  if (!members) {
    members = new Set(order);
    orderMembers.set(order, members);
  }
  return members.has(id);
}

function focusLinks(s: PublisherState, dirty: ReadonlyMap<NodeId, DirtyEntry>): Set<NodeId> {
  const oldFocus = s.publishedFocusedId;
  const nextFocus = s.readGlobals().focusedId;
  const links = new Set<NodeId>();
  if (oldFocus === nextFocus) return links;
  for (const [id, tree] of [
    [oldFocus, s.publishedNodes],
    [nextFocus, s.truth],
  ] as const) {
    if (id === null || !tree) continue;
    if (dirty.has(id)) links.add(id);
    let parent = tree.get(id)?.membership?.parentId;
    while (parent !== undefined) {
      const before = s.publishedNodes?.get(parent)?.lifecycle.state === 'visible';
      const after = s.truth.get(parent)?.lifecycle.state === 'visible';
      if (before !== after && dirty.has(parent)) links.add(parent);
      parent = tree.get(parent)?.membership?.parentId;
    }
  }
  return links;
}

/**
 * `entry` with every dirty entry that must publish beside it: the rest of its
 * structural group and the other side of a pending focus handoff. Include
 * unpublished memberships' parent groups when draining all gates or reading
 * an entry's effective deadline.
 */
export function linkedEntries(
  s: PublisherState,
  id: NodeId,
  entry: DirtyEntry,
  dirty: ReadonlyMap<NodeId, DirtyEntry>,
  includeParents = false,
): [NodeId, DirtyEntry][] {
  const linked: [NodeId, DirtyEntry][] = [[id, entry]];
  const seen = new Set([id]);
  const expanded = new Set<Set<DirtyEntry>>();
  const add = (key: NodeId | undefined, member: DirtyEntry | undefined) => {
    if (key === undefined || member === undefined || seen.has(key)) return;
    seen.add(key);
    linked.push([key, member]);
  };
  const focus = focusLinks(s, dirty);
  let includedFocus = false;
  for (const [key, member] of linked) {
    if (member.group && !expanded.has(member.group)) {
      expanded.add(member.group);
      for (const related of member.group) {
        if (dirty.get(related.id) === related) add(related.id, related);
      }
    }
    if (includeParents) {
      for (const parent of pendingParentsOf(s, key)) add(parent, dirty.get(parent));
    }
    if (!includedFocus && focus.has(key)) {
      includedFocus = true;
      for (const related of focus) add(related, dirty.get(related));
    }
  }
  return linked;
}

/**
 * A new membership needs the destination's order. A reparenting also
 * needs any earlier move that takes the destination out of its own subtree.
 */
export function pendingParentsOf(s: PublisherState, id: NodeId): NodeId[] {
  const parent = s.truth.get(id)?.membership?.parentId;
  const prior = s.publishedNodes?.get(id);
  if (parent === undefined || prior?.membership?.parentId === parent) return [];
  const dependencies: NodeId[] = [];
  const publishedParent = s.publishedNodes?.get(parent);
  if (
    s.dirty?.has(parent) &&
    !(
      publishedParent &&
      s.publishedLifecycles?.get(parent) === s.truth.get(parent)?.lifecycle &&
      containsChild(
        withheldOrders.get(publishedParent) ?? publishedParent.container?.childOrder,
        id,
      )
    )
  ) {
    dependencies.push(parent);
  }
  if (prior) {
    let moved: NodeId | undefined;
    let cursor: NodeId | undefined = parent;
    while (cursor !== undefined) {
      if (cursor === id) {
        if (moved !== undefined && !dependencies.includes(moved)) dependencies.push(moved);
        break;
      }
      const ancestor: NodeId | undefined = s.publishedNodes?.get(cursor)?.membership?.parentId;
      if (
        moved === undefined &&
        s.dirty?.has(cursor) &&
        ancestor !== s.truth.get(cursor)?.membership?.parentId
      )
        moved = cursor;
      cursor = ancestor;
    }
  }
  return dependencies;
}

/**
 * Bring published `rootIds` and `focusedId` up to what the published records
 * support: a root appears once its record has published, and focus moves only
 * when the published records agree on who holds it.
 */
export function publishGlobals(s: PublisherState): void {
  const published = s.publishedNodes;
  if (!published || !s.globalsDirty) return;
  const truth = s.readGlobals();
  const publishedRoot = (id: NodeId) => {
    const node = published.get(id);
    return node !== undefined && node.membership === undefined;
  };
  const ready = truth.rootIds.filter(
    (id) => publishedRoot(id) && s.publishedLifecycles?.get(id) === s.truth.get(id)?.lifecycle,
  );
  const visible = new Set(ready);
  const heldAt = new Map<number, NodeId[]>();
  let index = 0;
  for (const id of s.publishedRootIds) {
    if (visible.has(id)) index++;
    else if (publishedRoot(id)) {
      const held = heldAt.get(index);
      if (held) held.push(id);
      else heldAt.set(index, [id]);
    }
  }
  const rootIds: NodeId[] = [];
  for (let i = 0; i <= ready.length; i++) {
    for (const id of heldAt.get(i) ?? []) rootIds.push(id);
    if (i < ready.length) rootIds.push(ready[i]!);
  }
  if (
    rootIds.length !== s.publishedRootIds.length ||
    rootIds.some((id, index) => id !== s.publishedRootIds[index])
  ) {
    s.publishedRootIds = rootIds;
  }
  const old = s.publishedFocusedId;
  if (
    (old === null || published.get(old)?.focus?.state !== 'focused') &&
    (truth.focusedId === null || published.get(truth.focusedId)?.focus?.state === 'focused')
  ) {
    s.publishedFocusedId = truth.focusedId;
  }
  s.globalsDirty =
    s.publishedFocusedId !== truth.focusedId ||
    rootIds.length !== truth.rootIds.length ||
    rootIds.some((id, index) => id !== truth.rootIds[index]);
}
