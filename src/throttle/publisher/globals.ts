import type { Node, NodeId } from '../../node.js';
import type { DirtyEntry, PublisherState } from './state.js';

/** Full intended orders in published containers with withheld children. */
export const withheldOrders = new WeakMap<Node, readonly NodeId[]>();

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
  const oldFocus = s.publishedFocusedId;
  const nextFocus = s.readGlobals().focusedId;
  for (const [key, member] of linked) {
    if (member.group && !expanded.has(member.group)) {
      expanded.add(member.group);
      for (const related of member.group) {
        if (dirty.get(related.id) === related) add(related.id, related);
      }
    }
    if (includeParents) {
      const parent = pendingParent(s, key);
      if (parent !== undefined) add(parent, dirty.get(parent));
    }
    if (oldFocus !== null && nextFocus !== null && oldFocus !== nextFocus) {
      if (key === oldFocus) add(nextFocus, dirty.get(nextFocus));
      if (key === nextFocus) add(oldFocus, dirty.get(oldFocus));
    }
  }
  return linked;
}

/**
 * An unpublished membership needs its parent's new order before it can be
 * observed. Existing children can publish independent edits while it dwells.
 */
export function pendingParent(s: PublisherState, id: NodeId): NodeId | undefined {
  const parent = s.truth.get(id)?.membership?.parentId;
  if (
    parent === undefined ||
    s.publishedNodes?.get(id)?.membership?.parentId === parent ||
    !s.dirty?.has(parent)
  ) {
    return undefined;
  }
  const publishedParent = s.publishedNodes?.get(parent);
  if (
    publishedParent &&
    s.publishedLifecycles?.get(parent) === s.truth.get(parent)?.lifecycle &&
    (withheldOrders.get(publishedParent) ?? publishedParent.container?.childOrder)?.includes(id)
  )
    return undefined;
  return parent;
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
