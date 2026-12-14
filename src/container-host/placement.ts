import type { Affordance, PlacementProposal } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import type { HostState } from './state.js';
import type { PlacementCommit } from './types.js';

/** `affects` carries only real child ids, so a miss resolves to false rather than throwing. */
export function affectsResizeLocked(store: Store, affects: Affordance['affects']): boolean {
  return affects?.some((cid) => store.isLocked(cid as NodeId, 'resize')) === true;
}

/** Placement bags are JSON-safe by contract and a few keys wide, so comparing
 *  by value costs nothing measurable. Identity would report every gesture as a
 *  change: a strategy rebuilds `size` as a fresh object on each write. */
export function placementEqual(
  a: Readonly<Record<string, unknown>>,
  b: Readonly<Record<string, unknown>>,
): boolean {
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    if (!(k in b)) return false;
    const va = a[k];
    const vb = b[k];
    if (va === vb) continue;
    if (typeof va !== 'object' || typeof vb !== 'object' || va === null || vb === null)
      return false;
    if (JSON.stringify(va) !== JSON.stringify(vb)) return false;
  }
  return true;
}

function patchedPlacement(
  placement: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>>,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...placement };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete next[key];
    else next[key] = value;
  }
  return next;
}

export function registerPlacementControl(
  s: HostState,
  id: NodeId,
  commit: PlacementCommit,
): () => void {
  const registration = { commit };
  s.placementControls.set(id, registration);
  trace('layout', `registerPlacementControl: ${id} (total: ${s.placementControls.size})`);
  return () => {
    if (s.placementControls.get(id) === registration) s.placementControls.delete(id);
  };
}

export function writePlacement(
  s: HostState,
  id: NodeId,
  patch: Record<string, unknown>,
  affordanceId: string,
): void {
  const commit = s.placementControls.get(id)?.commit;
  if (!commit) {
    s.store.patchPlacement(id, patch);
    return;
  }
  const { placement } = s.store.assertPlacementPatch(id, patch);
  const next = patchedPlacement(placement, patch);
  trace('layout', `placement write diverted to host: ${id} (${affordanceId})`);
  commit(next, { affordanceId, parentId: s.parentId });
}

/** Apply the uncontrolled patches before notifying any placement owner. */
export function applyPlacements(
  s: HostState,
  proposals: readonly PlacementProposal[],
  affordanceId: string,
  written?: Set<NodeId>,
  beforeNotify?: () => void,
): void {
  const patches = new Map<NodeId, Record<string, unknown>>();
  for (const { id, patch } of proposals) patches.set(id, { ...patches.get(id), ...patch });
  const uncontrolled: PlacementProposal[] = [];
  const notices: {
    id: NodeId;
    commit: PlacementCommit;
    next: Record<string, unknown>;
    resized: boolean;
  }[] = [];
  for (const [id, patch] of patches) {
    const membership = s.store.getNodeTruth(id)?.membership;
    if (membership?.parentId !== s.parentId) continue;
    if (
      ('size' in patch || 'span' in patch || 'share' in patch) &&
      s.store.isLocked(id, 'resize')
    ) {
      trace('layout', `affordance ${affordanceId}: resize proposal refused for locked child ${id}`);
      return;
    }
    s.store.assertPlacementPatch(id, patch);
    const next = patchedPlacement(membership.placement, patch);
    if (placementEqual(membership.placement, next)) continue;
    const commit = s.placementControls.get(id)?.commit;
    if (commit) notices.push({ id, commit, next, resized: 'size' in patch || 'share' in patch });
    else uncontrolled.push({ id, patch });
  }
  const write = () => {
    for (const { id, patch } of uncontrolled) {
      s.store.patchPlacement(id, patch);
      if ('size' in patch || 'share' in patch) written?.add(id);
    }
  };
  if (uncontrolled.length > 1) s.store.transact(write, affordanceId);
  else write();
  beforeNotify?.();
  for (const { id, commit, next, resized } of notices) {
    commit(next, { affordanceId, parentId: s.parentId });
    if (resized) written?.add(id);
  }
}
