import { WindeaseError } from '../errors.js';
import { normalizeLegacyChildOrder, normalizeLegacyMembership } from './migrate/renames.js';
import { foldLegacyPlacementLock, migrateToV4 } from './migrate/v4.js';
import { migrateToV5 } from './migrate/v5.js';
import type { SerializedStore } from './types.js';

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
  const nodes = src.nodes.map((sn) => structuredClone(sn));
  normalizeLegacyChildOrder(nodes);
  normalizeLegacyMembership(nodes);
  if (version < 4) migrateToV4(nodes);
  if (version < 5) migrateToV5(nodes, graftIds);

  let rootPlacement: Record<string, unknown> | undefined;
  if (src.rootPlacement !== undefined) {
    rootPlacement = structuredClone(src.rootPlacement) as Record<string, unknown> & {
      locked?: boolean;
    };
    if (version < 4 && graftIds !== undefined) {
      const placementLock = foldLegacyPlacementLock(rootPlacement);
      if (placementLock) {
        const rootNode = nodes.find((n) => n.id === src.rootIds[0]);
        if (rootNode) rootNode.lock = { ...rootNode.lock, ...placementLock };
      }
    }
  }

  const out: SerializedStore = {
    version: 5,
    nodes,
    rootIds: [...src.rootIds],
    focusedId: src.focusedId ?? null,
  };
  if (rootPlacement !== undefined) out.rootPlacement = rootPlacement;
  return out;
}
