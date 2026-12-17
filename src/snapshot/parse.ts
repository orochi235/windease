import { WindeaseError } from '../errors.js';
import { normalizeLegacyChildOrder, normalizeLegacyMembership } from './migrate/renames.js';
import { foldLegacyPlacementLock, migrateToV4 } from './migrate/v4.js';
import { migrateToV5 } from './migrate/v5.js';
import type { SerializedNode, SerializedStore } from './types.js';

/** Older serializers kept links to destroyed records they omitted. */
function pruneOmittedBranches(nodes: SerializedNode[], rootIds: readonly string[]): Set<string> {
  const saved = new Set(nodes.map(({ id }) => id));
  const children = new Map<string, string[]>();
  const pending = rootIds.filter((id) => !saved.has(id));
  for (const node of nodes) {
    for (const id of node.container?.childOrder ?? []) {
      if (!saved.has(id)) pending.push(id);
    }
    if (!node.membership) continue;
    const parentId = node.membership.parentId;
    const siblings = children.get(parentId);
    if (siblings) siblings.push(node.id);
    else children.set(parentId, [node.id]);
  }
  const omitted = new Set<string>();
  while (pending.length > 0) {
    const id = pending.pop()!;
    if (omitted.has(id)) continue;
    omitted.add(id);
    saved.delete(id);
    for (const child of children.get(id) ?? []) pending.push(child);
  }
  return saved;
}

/** Version-check, clone, and migrate to v5. The clone matters: the caller
 *  may reuse the snapshot object they passed in. */
export function parseSnapshot(snap: unknown, graftIds?: Iterable<string>): SerializedStore {
  const versioned = snap as { version?: number };
  if (!versioned || typeof versioned !== 'object' || typeof versioned.version !== 'number') {
    throw new WindeaseError(
      'unsupported-snapshot-version',
      'snapshot is missing a numeric version field',
    );
  }
  const version = versioned.version;
  if (version !== 2 && version !== 3 && version !== 4 && version !== 5) {
    throw new WindeaseError('unsupported-snapshot-version', `unknown snapshot version: ${version}`);
  }
  const src = snap as SerializedStore;
  let nodes = src.nodes.map((sn) => structuredClone(sn));
  let rootIds = [...src.rootIds];
  let focusedId = src.focusedId ?? null;
  normalizeLegacyChildOrder(nodes);
  normalizeLegacyMembership(nodes);
  if (version < 4) migrateToV4(nodes);
  if (version < 5) {
    const saved = pruneOmittedBranches(nodes, rootIds);
    nodes = nodes.filter(({ id }) => saved.has(id));
    for (const node of nodes) {
      if (node.container)
        node.container.childOrder = node.container.childOrder.filter((id) => saved.has(id));
    }
    rootIds = rootIds.filter((id) => saved.has(id));
    if (focusedId !== null && !saved.has(focusedId)) focusedId = null;
    migrateToV5(nodes, graftIds);
  }

  let rootPlacement: Record<string, unknown> | undefined;
  if (src.rootPlacement !== undefined) {
    rootPlacement = structuredClone(src.rootPlacement) as Record<string, unknown> & {
      locked?: boolean;
    };
    if (version < 4 && graftIds !== undefined) {
      const placementLock = foldLegacyPlacementLock(rootPlacement);
      if (placementLock) {
        const rootNode = nodes.find((n) => n.id === rootIds[0]);
        if (rootNode) rootNode.lock = { ...rootNode.lock, ...placementLock };
      }
    }
  }

  const out: SerializedStore = {
    version: 5,
    nodes,
    rootIds,
    focusedId,
  };
  if (rootPlacement !== undefined) out.rootPlacement = rootPlacement;
  return out;
}
