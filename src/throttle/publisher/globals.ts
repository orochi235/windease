import type { NodeId } from '../../node.js';
import type { DirtyEntry, PublisherState } from './state.js';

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
  include?: (id: NodeId, entry: DirtyEntry) => boolean,
): [NodeId, DirtyEntry][] {
  const linked: [NodeId, DirtyEntry][] = [[id, entry]];
  const seen = new Set([id]);
  const expanded = new Set<Set<DirtyEntry>>();
  const add = (key: NodeId | undefined, member: DirtyEntry | undefined) => {
    if (
      key === undefined ||
      member === undefined ||
      seen.has(key) ||
      include?.(key, member) === false
    )
      return;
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
  const rootIds = truth.rootIds.filter(publishedRoot);
  for (const [index, id] of s.publishedRootIds.entries()) {
    // A removed root remains visible until its own deletion publishes.
    if (publishedRoot(id) && !truth.rootIds.includes(id)) rootIds.splice(index, 0, id);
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
