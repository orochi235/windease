import { rendersSubtree } from '../../focus/successor.js';
import type { Node, NodeId } from '../../node.js';
import {
  type DirtyEntry,
  type LayoutView,
  notifyDeadline,
  type PublicationLinks,
  type PublisherState,
} from './state.js';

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

function focusPath(tree: ReadonlyMap<NodeId, Node> | null, id: NodeId | null): NodeId[] {
  const path: NodeId[] = [];
  for (
    let cursor = id ?? undefined;
    cursor !== undefined;
    cursor = tree?.get(cursor)?.membership?.parentId
  ) {
    path.push(cursor);
  }
  return path;
}

export function updateFocusEpisode(s: PublisherState, nextFocus: NodeId | null): void {
  if (nextFocus === s.publishedFocusedId) s.focusEpisode = undefined;
  else if (!s.focusEpisode) {
    const since = s.clock.now();
    s.focusEpisode = { since, notifyAt: notifyDeadline(s, since) };
  }
}

/**
 * The focus handoff and the chosen children waiting to publish. Both ask
 * layouts. Reuse their answers while the queried views and layout inputs agree.
 */
export function publicationLinks(s: PublisherState): PublicationLinks {
  const { revision, publishedFocusedId, links } = s;
  const version = s.shown?.version() ?? 0;
  const { focusedId } = s.readGlobals();
  if (
    links?.revision === revision &&
    links.version === version &&
    links.publishedFocusedId === publishedFocusedId &&
    links.focusedId === focusedId &&
    links.layouts.every(({ view, parent, inputs }) => {
      const current = s.shown?.inputs(view, parent);
      return (
        current !== undefined &&
        inputs?.length === current.length &&
        inputs.every((input, index) => input === current[index])
      );
    })
  )
    return links;
  const dirty = s.dirty ?? new Map<NodeId, DirtyEntry>();
  const layouts = {
    truth: new Map<NodeId, readonly unknown[] | undefined>(),
    published: new Map<NodeId, readonly unknown[] | undefined>(),
    mixed: new Map<NodeId, readonly unknown[] | undefined>(),
  };
  const track: TrackLayout = (view, parent) => {
    if (!layouts[view].has(parent)) layouts[view].set(parent, s.shown?.inputs(view, parent));
  };
  const focus = focusLinks(s, dirty, focusedId, track);
  const chosen = chosenLinks(s, dirty, track);
  s.links = {
    revision,
    version,
    publishedFocusedId,
    focusedId,
    focus,
    chosen,
    layouts: (['truth', 'published', 'mixed'] as const).flatMap((view) =>
      [...layouts[view]].map(([parent, inputs]) => ({ view, parent, inputs })),
    ),
  };
  return s.links;
}

type TrackLayout = (view: LayoutView, parent: NodeId) => void;

/** A container must wait for withheld children that change which other records it draws. */
function chosenLinks(
  s: PublisherState,
  dirty: ReadonlyMap<NodeId, DirtyEntry>,
  track: TrackLayout,
): Map<NodeId, NodeId[]> {
  const links = new Map<NodeId, NodeId[]>();
  const shown = s.shown;
  if (!shown) return links;
  const candidates = new Map<NodeId, Set<NodeId>>();
  const record = (parent: NodeId | undefined, id: NodeId) => {
    if (parent === undefined || !dirty.has(parent)) return;
    let children = candidates.get(parent);
    if (!children) {
      children = new Set();
      candidates.set(parent, children);
    }
    children.add(id);
  };
  for (const id of dirty.keys()) {
    const before = s.publishedNodes?.get(id)?.membership?.parentId;
    const after = s.truth.get(id)?.membership?.parentId;
    record(before, id);
    if (after !== before) record(after, id);
  }
  const link = (from: NodeId, to: NodeId) => {
    const others = links.get(from);
    if (others) others.push(to);
    else links.set(from, [to]);
  };
  for (const [parent, children] of candidates) {
    track('truth', parent);
    track('mixed', parent);
    const truth = shown.drawn('truth', parent);
    const mixed = shown.drawn('mixed', parent);
    if (!truth || !mixed) continue;
    let emptiesChoice = false;
    if (mixed.size === 0 && truth.size === 1) {
      track('published', parent);
      const before = shown.drawn('published', parent);
      emptiesChoice = before !== undefined && [...before].some((id) => !truth.has(id));
    }
    if (!emptiesChoice && ![...mixed].some((id) => !truth.has(id))) continue;

    const accountsForDifference = (answer: ReadonlySet<NodeId>, changes: ReadonlySet<NodeId>) => {
      // A strip adding or removing a pane independently leaves every other pane alone.
      for (const id of mixed)
        if (!changes.has(id) && !answer.has(id) && !truth.has(id)) return true;
      for (const id of answer) if (!changes.has(id) && !mixed.has(id) && truth.has(id)) return true;
      return false;
    };
    const linked = new Set<NodeId>();
    for (const id of children) {
      const one = new Set([id]);
      const answer = shown.drawn('mixed', parent, one);
      if (
        answer &&
        (accountsForDifference(answer, one) || (emptiesChoice && truth.has(id) && answer.has(id)))
      )
        linked.add(id);
    }
    if (children.size > 1 && linked.size < children.size) {
      // Several records can be needed to change a choice. Compare the whole batch
      // with and without each remaining candidate so independent additions stay free.
      const together = shown.drawn('mixed', parent, children);
      if (together) {
        for (const id of children) {
          if (linked.has(id)) continue;
          const others = new Set(children);
          others.delete(id);
          const without = shown.drawn('mixed', parent, others);
          if (!without) continue;
          const affectsOther = [...mixed, ...truth].some(
            (other) =>
              other !== id &&
              mixed.has(other) !== truth.has(other) &&
              together.has(other) === truth.has(other) &&
              without.has(other) !== together.has(other),
          );
          if (affectsOther) linked.add(id);
        }
      }
    }
    for (const id of linked) {
      link(id, parent);
      link(parent, id);
    }
  }
  return links;
}

function focusLinks(
  s: PublisherState,
  dirty: ReadonlyMap<NodeId, DirtyEntry>,
  nextFocus: NodeId | null,
  track: TrackLayout,
): Set<NodeId> {
  const oldFocus = s.publishedFocusedId;
  const links = new Set<NodeId>();
  if (oldFocus === null && nextFocus === null) return links;
  const before = focusPath(s.publishedNodes, oldFocus);
  const after = focusPath(s.truth, nextFocus);
  if (
    oldFocus === nextFocus &&
    before.length === after.length &&
    before.every((id, index) => after[index] === id)
  )
    return links;
  for (const id of [oldFocus, nextFocus]) if (id !== null && dirty.has(id)) links.add(id);
  for (const id of new Set([...before.slice(1), ...after.slice(1)])) {
    if (!dirty.has(id)) continue;
    const published = s.publishedNodes?.get(id);
    const truth = s.truth.get(id);
    if (
      (published !== undefined && rendersSubtree(published)) !==
        (truth !== undefined && rendersSubtree(truth)) ||
      published?.membership?.parentId !== truth?.membership?.parentId
    )
      links.add(id);
  }
  const shown = s.shown;
  if (shown) {
    for (const path of [before, after]) {
      path.forEach((parent, index) => {
        const child = path[index - 1];
        if (child === undefined || (!dirty.has(parent) && !dirty.has(child))) return;
        track('published', parent);
        track('truth', parent);
        const was = shown.drawn('published', parent)?.has(child) ?? false;
        const will = shown.drawn('truth', parent)?.has(child) ?? false;
        if (was === will) return;
        if (dirty.has(child)) links.add(child);
        if (dirty.has(parent)) {
          track('mixed', parent);
          const parentAlone = shown.drawn('mixed', parent)?.has(child) ?? false;
          const childAlone = dirty.has(child)
            ? (shown.drawn('published', parent, new Set([child]))?.has(child) ?? false)
            : was;
          if (parentAlone !== was || childAlone !== will) links.add(parent);
        }
      });
    }
  }
  return links;
}

/**
 * `entry` with every dirty entry that must publish beside it: the rest of its
 * structural group, the other side of a pending focus handoff, and the child its
 * layout has chosen or the parent that chose it. Include
 * unpublished memberships' parent groups when draining all gates or reading
 * an entry's effective deadline.
 */
export function linkedEntries(
  s: PublisherState,
  id: NodeId,
  entry: DirtyEntry,
  dirty: ReadonlyMap<NodeId, DirtyEntry>,
  { focus, chosen }: PublicationLinks,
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
  let includedFocus = false;
  let visited = 0;
  while (visited < linked.length) {
    while (visited < linked.length) {
      const [key, member] = linked[visited++]!;
      if (member.group && !expanded.has(member.group)) {
        expanded.add(member.group);
        for (const related of member.group) {
          if (dirty.get(related.id) === related) add(related.id, related);
        }
      }
      for (const related of chosen.get(key) ?? []) add(related, dirty.get(related));
      if (!includedFocus && focus.has(key)) {
        includedFocus = true;
        for (const related of focus) add(related, dirty.get(related));
      }
    }
    if (includeParents) {
      for (const parent of pendingGroupParents(s, linked)) add(parent, dirty.get(parent));
    }
  }
  return linked;
}

/**
 * A new membership needs the destination's order. A reparenting also
 * needs any earlier move that takes the destination out of its own subtree.
 */
export function pendingGroupParents(
  s: PublisherState,
  group: readonly [NodeId, DirtyEntry][],
): NodeId[] {
  const members = new Set(group.map(([id]) => id));
  const dependencies = new Set<NodeId>();
  for (const [id] of group) {
    const parent = s.truth.get(id)?.membership?.parentId;
    const prior = s.publishedNodes?.get(id);
    if (parent === undefined || prior?.membership?.parentId === parent) continue;
    const publishedParent = s.publishedNodes?.get(parent);
    if (
      !members.has(parent) &&
      s.dirty?.has(parent) &&
      !(
        publishedParent &&
        s.publishedLifecycles?.get(parent) === s.truth.get(parent)?.lifecycle &&
        containsChild(
          withheldOrders.get(publishedParent) ?? publishedParent.container?.childOrder,
          id,
        )
      )
    )
      dependencies.add(parent);

    if (!prior) continue;
    // Test the wave's actual parent updates together. If they form a cycle
    // over the published tree, await a pending move along that old path.
    let moved: NodeId | undefined;
    const seen = new Set<NodeId>();
    for (let cursor: NodeId | undefined = parent; cursor !== undefined; ) {
      if (cursor === id) {
        if (moved !== undefined) dependencies.add(moved);
        break;
      }
      if (seen.has(cursor)) break;
      seen.add(cursor);
      const before: NodeId | undefined = s.publishedNodes?.get(cursor)?.membership?.parentId;
      const after: NodeId | undefined = s.truth.get(cursor)?.membership?.parentId;
      const inGroup = members.has(cursor);
      if (!inGroup && moved === undefined && before !== after && s.dirty?.has(cursor))
        moved = cursor;
      cursor = inGroup ? after : before;
    }
  }
  return [...dependencies];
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
  updateFocusEpisode(s, truth.focusedId);
  s.globalsDirty =
    s.publishedFocusedId !== truth.focusedId ||
    rootIds.length !== truth.rootIds.length ||
    rootIds.some((id, index) => id !== truth.rootIds[index]);
}
