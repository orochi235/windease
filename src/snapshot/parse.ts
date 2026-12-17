import { WindeaseError } from '../errors.js';
import { normalizeLegacyChildOrder, normalizeLegacyMembership } from './migrate/renames.js';
import { foldLegacyPlacementLock, migrateToV4 } from './migrate/v4.js';
import { migrateToV5 } from './migrate/v5.js';
import type { SerializedNode, SerializedStore } from './types.js';

/** Older serializers kept links to destroyed records they omitted. */
function omittedBranches(nodes: SerializedNode[], rootIds: readonly string[]): Set<string> {
  const saved = new Set(nodes.map(({ id }) => id));
  const pending = rootIds.filter((id) => !saved.has(id));
  for (const node of nodes) {
    for (const id of node.container?.childOrder ?? []) {
      if (!saved.has(id)) pending.push(id);
    }
  }
  const omitted = new Set<string>();
  if (pending.length === 0) return omitted;
  const children = new Map<string, string[]>();
  for (const node of nodes) {
    if (!node.membership) continue;
    const parentId = node.membership.parentId;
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
  const byId = new Map(retained.map((node) => [node.id, node]));
  for (const parent of retained) {
    const container = parent.container;
    if (!container) continue;
    const order = container.childOrder.filter((id) => !omitted.has(id));
    if (order.length === container.childOrder.length) continue;
    container.childOrder = order;
    for (const [index, id] of order.entries()) {
      const membership = byId.get(id)?.membership;
      if (membership?.parentId !== parent.id) continue;
      if (typeof membership.placement.pinned === 'number') membership.placement.pinned = index;
    }
  }
  return retained;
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
  if (version < 5) {
    if (focusedId !== null && !nodes.some(({ id }) => id === focusedId)) focusedId = null;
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
