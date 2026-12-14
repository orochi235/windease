import type { NodeId } from '../../node.js';
import type { DirtyEntry, PublisherState } from './state.js';

/**
 * `entry` with every dirty entry that must publish beside it: the rest of its
 * structural group, and the other side of a pending focus handoff.
 */
export function linkedEntries(
  s: PublisherState,
  id: NodeId,
  entry: DirtyEntry,
  dirty: ReadonlyMap<NodeId, DirtyEntry>,
): [NodeId, DirtyEntry][] {
  const linked: [NodeId, DirtyEntry][] = [[id, entry]];
  const seen = new Set([id]);
  const add = (key: NodeId | undefined, member: DirtyEntry | undefined) => {
    if (key === undefined || member === undefined || seen.has(key)) return;
    seen.add(key);
    linked.push([key, member]);
  };
  const oldFocus = s.publishedFocusedId;
  const nextFocus = s.readGlobals().focusedId;
  for (const [key, member] of linked) {
    for (const related of member.group ?? []) {
      if (dirty.get(related.id) === related) add(related.id, related);
    }
    if (oldFocus && nextFocus && oldFocus !== nextFocus) {
      if (key === oldFocus) add(nextFocus, dirty.get(nextFocus));
      if (key === nextFocus) add(oldFocus, dirty.get(oldFocus));
    }
  }
  return linked;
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
  const rootIds = truth.rootIds.filter((id) => published.has(id));
  for (const [index, id] of s.publishedRootIds.entries()) {
    // A removed root remains visible until its own deletion publishes.
    if (published.has(id) && !truth.rootIds.includes(id)) rootIds.splice(index, 0, id);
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
