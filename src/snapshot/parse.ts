import { WindeaseError } from '../errors.js';
import { normalizeLegacyChildOrder, normalizeLegacyMembership } from './migrate/renames.js';
import { foldLegacyPlacementLock, migrateToV4 } from './migrate/v4.js';
import { isLegacySplit, isLegacySplitTree, migrateToV5 } from './migrate/v5.js';
import { migratePlacementToV6, migrateToV6 } from './migrate/v6.js';
import type { SerializedNode, SerializedStore } from './types.js';
import { validateSnapshotLinks } from './validate.js';

/** Older serializers kept links to destroyed records they omitted. */
function omittedBranches(nodes: SerializedNode[], rootIds: readonly string[]): Set<string> {
  const saved = new Set(nodes.map(({ id }) => id));
  const pending = rootIds.filter((id) => !saved.has(id));
  const listed = new Set<string>();
  for (const node of nodes) {
    for (const id of node.container?.childOrder ?? []) {
      if (!saved.has(id)) pending.push(id);
      else listed.add(id);
    }
  }
  const omitted = new Set<string>();
  const children = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.membership) continue;
    const parentId = node.membership.parentId;
    if (!saved.has(parentId)) {
      // A surviving container that lists this child exposes a conflicting link.
      // Leave the child for validation rather than hiding the conflict by pruning it.
      if (listed.has(node.id)) continue;
      pending.push(parentId);
    }
    const siblings = children.get(parentId);
    if (siblings) siblings.push(node.id);
    else children.set(parentId, [node.id]);
  }
  while (pending.length > 0) {
    const id = pending.pop()!;
    if (omitted.has(id)) continue;
    omitted.add(id);
    for (const child of children.get(id) ?? []) pending.push(child);
  }
  return omitted;
}

function pruneOmittedBranches(
  nodes: SerializedNode[],
  omitted: ReadonlySet<string>,
): SerializedNode[] {
  const retained = nodes.filter(({ id }) => !omitted.has(id));
  for (const { container } of retained) {
    if (container) container.childOrder = container.childOrder.filter((id) => !omitted.has(id));
  }
  return retained;
}

/** Version-check, clone, and migrate to v6. The clone matters: the caller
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
  if (version !== 2 && version !== 3 && version !== 4 && version !== 5 && version !== 6) {
    throw new WindeaseError('unsupported-snapshot-version', `unknown snapshot version: ${version}`);
  }
  const src = snap as SerializedStore;
  let nodes = src.nodes.map((sn) => {
    const container = sn.container;
    if (version < 5 && container) {
      const { strategyId, state } = container;
      if (
        strategyId === 'stack' ||
        strategyId === 'binarySplit' ||
        (isLegacySplit(strategyId) && state != null && !isLegacySplitTree(state))
      ) {
        // A non-null invalid tree selects migration's flat fallback.
        return structuredClone({ ...sn, container: { ...container, state: false } });
      }
    }
    return structuredClone(sn);
  });
  let rootIds = [...src.rootIds];
  let focusedId = src.focusedId ?? null;
  normalizeLegacyChildOrder(nodes);
  normalizeLegacyMembership(nodes);
  if (version < 4) migrateToV4(nodes);
  // Ahead of the v5 step, which reads pins.
  if (version < 6) migrateToV6(nodes);
  if (version < 6) {
    const omitted = omittedBranches(nodes, rootIds);
    if (omitted.size) {
      nodes = pruneOmittedBranches(nodes, omitted);
      rootIds = rootIds.filter((id) => !omitted.has(id));
      if (focusedId !== null && omitted.has(focusedId)) focusedId = null;
      if (version === 5)
        console.warn(
          `[windease] snapshot dropped missing nodes and their descendants: ${[...omitted].sort().join(', ')}`,
        );
    }
  }
  if (version < 5) {
    validateSnapshotLinks(nodes);
    if (focusedId !== null && !nodes.some(({ id }) => id === focusedId)) focusedId = null;
    migrateToV5(nodes, graftIds);
  }

  let rootPlacement: Record<string, unknown> | undefined;
  if (src.rootPlacement !== undefined) {
    rootPlacement = structuredClone(src.rootPlacement) as Record<string, unknown> & {
      locked?: boolean;
    };
    if (version < 6) migratePlacementToV6(rootPlacement);
    if (version < 4 && graftIds !== undefined) {
      const placementLock = foldLegacyPlacementLock(rootPlacement);
      if (placementLock) {
        const rootNode = nodes.find((n) => n.id === rootIds[0]);
        if (rootNode) rootNode.lock = { ...rootNode.lock, ...placementLock };
      }
    }
  }

  const out: SerializedStore = {
    version: 6,
    nodes,
    rootIds,
    focusedId,
  };
  if (rootPlacement !== undefined) out.rootPlacement = rootPlacement;
  return out;
}
