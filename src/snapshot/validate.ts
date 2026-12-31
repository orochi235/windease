import { DuplicateNodeError, InvariantViolationError } from '../errors.js';
import { asNodeId } from '../node.js';
import type { SerializedNode } from './types.js';

export function validateSnapshotLinks(nodes: SerializedNode[]): Map<string, SerializedNode> {
  const byId = new Map<string, SerializedNode>();
  const children = new Map<string, Set<string>>();
  for (const sn of nodes) {
    if (byId.has(sn.id)) throw new DuplicateNodeError(asNodeId(sn.id));
    byId.set(sn.id, sn);
    if (sn.container) children.set(sn.id, new Set(sn.container.childOrder));
  }

  for (const sn of nodes) {
    if (!sn.membership) continue;
    const parent = byId.get(sn.membership.parentId);
    if (!parent) {
      throw new InvariantViolationError(
        'orphan-child',
        `node ${sn.id} has parentId ${sn.membership.parentId} but no such node`,
        { id: sn.id, parentId: sn.membership.parentId },
      );
    }
    if (!parent.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `node ${sn.id}'s parent ${parent.id} has no container`,
        { id: sn.id, parentId: parent.id },
      );
    }
    if (!children.get(parent.id)?.has(sn.id)) {
      throw new InvariantViolationError(
        'broken-bidi-link',
        `node ${sn.id} claims parent ${parent.id} but parent doesn't list it`,
        { id: sn.id, parentId: parent.id },
      );
    }
  }

  for (const sn of nodes) {
    if (!sn.container) continue;
    const listed = new Set<string>();
    for (const cid of sn.container.childOrder) {
      if (listed.has(cid)) throw new DuplicateNodeError(asNodeId(cid));
      listed.add(cid);
      const child = byId.get(cid);
      if (!child) {
        throw new InvariantViolationError(
          'missing-child',
          `node ${sn.id} lists child ${cid}, which is not in the snapshot`,
          { id: cid, parentId: sn.id },
        );
      }
      if (child.membership?.parentId !== sn.id) {
        throw new InvariantViolationError(
          'broken-bidi-link',
          `node ${sn.id} lists child ${cid}, whose parent is ${child.membership?.parentId ?? 'none'}`,
          { id: cid, parentId: sn.id },
        );
      }
    }
  }

  return byId;
}

/**
 * Everything registration would otherwise trip over partway through: unique
 * ids, parent and child agreeing in both directions, roots without a
 * membership, every node reachable from a root, and at most one focused node.
 * Runs before anything is written, because neither the in-place hydrate's
 * wipe nor `store.transact` can be undone. `strayRoots` admits an unlisted
 * node with no membership as an extra root, which hydrate does and graft
 * cannot.
 */
export function validateSnapshot(
  nodes: SerializedNode[],
  rootIds: readonly string[],
  opts: { strayRoots: boolean; focusedId: string | null },
): readonly string[] {
  const byId = validateSnapshotLinks(nodes);
  const roots = new Set<string>();
  for (const rid of rootIds) {
    if (roots.has(rid)) throw new DuplicateNodeError(asNodeId(rid));
    roots.add(rid);
    if (!byId.has(rid)) {
      throw new InvariantViolationError('missing-root', `root ${rid} is not in the snapshot`, {
        id: rid,
      });
    }
    if (byId.get(rid)?.membership) {
      throw new InvariantViolationError(
        'root-has-membership',
        `root ${rid} has a membership in ${byId.get(rid)?.membership?.parentId}`,
        { id: rid },
      );
    }
  }
  if (opts.strayRoots) {
    for (const sn of nodes) if (!sn.membership) roots.add(sn.id);
  }
  // Links agree both ways by now, so each node is listed by at most one parent
  // and a walk from the roots reaches every node exactly once.
  const reached = new Set<string>();
  const pending = [...roots];
  while (pending.length > 0) {
    const id = pending.pop()!;
    const sn = byId.get(id);
    if (!sn || reached.has(id)) continue;
    reached.add(id);
    for (const cid of sn.container?.childOrder ?? []) pending.push(cid);
  }
  for (const sn of nodes) {
    if (!reached.has(sn.id)) {
      throw new InvariantViolationError(
        'unreachable-node',
        `node ${sn.id} not reachable from rootIds`,
        { id: sn.id },
      );
    }
  }

  let focusedSeen: string | null = null;
  for (const sn of nodes) {
    if (sn.focus?.state === 'focused') {
      if (focusedSeen !== null) {
        throw new InvariantViolationError(
          'multi-focus',
          `multiple focused nodes in snapshot: ${focusedSeen}, ${sn.id}`,
          { ids: [focusedSeen, sn.id] },
        );
      }
      focusedSeen = sn.id;
    }
  }
  if (focusedSeen !== opts.focusedId) {
    throw new InvariantViolationError(
      'conflicting-focus',
      'snapshot focusedId disagrees with its node focus states',
      { focusedId: opts.focusedId, focusedNode: focusedSeen },
    );
  }
  return [...roots];
}
