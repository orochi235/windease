import {
  APPLY_ATOMIC_PLACEMENT,
  type AtomicPlacementProposals,
  DEFER_PLACEMENT_OWNERS,
} from '../layout/placement-proposal.js';
import type { Affordance, PlacedRect, PlacementProposal } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import type { MutateOptions, Store } from '../store/index.js';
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
    if (!Object.hasOwn(b, k)) return false;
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
    else
      Object.defineProperty(next, key, {
        value,
        enumerable: true,
        configurable: true,
        writable: true,
      });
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
  opts?: MutateOptions,
): void {
  if (s.destroyed || s.store.getNodeTruth(id)?.membership?.parentId !== s.parentId) return;
  const deferred = (
    opts as (MutateOptions & { [DEFER_PLACEMENT_OWNERS]?: (() => void)[] }) | undefined
  )?.[DEFER_PLACEMENT_OWNERS];
  const commit = s.placementControls.get(id)?.commit;
  if (!commit) {
    s.store.patchPlacement(id, patch, opts);
    return;
  }
  const { placement } = s.store.assertPlacementPatch(id, patch, opts);
  const next = patchedPlacement(placement, patch);
  const notify = () => {
    if (s.destroyed || s.placementControls.get(id)?.commit !== commit) return;
    if (s.store.getNodeTruth(id)?.membership?.parentId !== s.parentId) return;
    trace('layout', `placement write diverted to host: ${id} (${affordanceId})`);
    commit(next, { affordanceId, parentId: s.parentId });
  };
  if (deferred) deferred.push(notify);
  else notify();
}

/** A strategy may pin an indirectly affected pane to the extent it already
 *  renders. Size keys carried over from placement do not change the other axis. */
function holdsRenderedSize(
  current: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>>,
  rendered: PlacedRect | undefined,
): boolean {
  if (!rendered || Object.keys(patch).length !== 1) return false;
  const nextSize = patch.size;
  if (!nextSize || typeof nextSize !== 'object') return false;
  const previous = current.size as Partial<Record<'w' | 'h', unknown>> | undefined;
  const next = nextSize as Partial<Record<'w' | 'h', unknown>>;
  return (['w', 'h'] as const).every((axis) => {
    const asked = next[axis];
    return (
      asked === previous?.[axis] ||
      (typeof asked === 'number' && Math.abs(asked - rendered[axis]) <= 1e-6)
    );
  });
}

/** Commit placement and state together before notifying any placement owner. */
export function applyPlacements(
  s: HostState,
  proposals: AtomicPlacementProposals,
  affordanceId: string,
  rendered: ReadonlyMap<NodeId, PlacedRect>,
  isCurrent: () => boolean,
  written?: Set<NodeId>,
  prepareState?: () => (() => void) | undefined,
  held?: Set<NodeId>,
): void {
  if (s.destroyed || !isCurrent()) return;
  const atomic = proposals[APPLY_ATOMIC_PLACEMENT];
  const atomicWrites = atomic && new Map<NodeId, Node['lifecycle']>();
  const patches = new Map<NodeId, Record<string, unknown>>();
  for (const { id, patch } of proposals) patches.set(id, { ...patches.get(id), ...patch });
  type PlannedPlacement = PlacementProposal & { lifecycle: Node['lifecycle']; hold: boolean };
  const uncontrolled: PlannedPlacement[] = [];
  const notices: (PlannedPlacement & { control: { commit: PlacementCommit } })[] = [];
  const currentMembership = (id: NodeId, lifecycle: Node['lifecycle']) => {
    const node = s.store.getNodeTruth(id);
    return node?.lifecycle === lifecycle && node.membership?.parentId === s.parentId
      ? node.membership
      : undefined;
  };
  for (const [id, patch] of patches) {
    const node = s.store.getNodeTruth(id);
    if (!node || node.membership?.parentId !== s.parentId) continue;
    const { membership } = node;
    const resizing = 'size' in patch || 'share' in patch;
    const locked = (resizing || 'span' in patch) && s.store.isLocked(id, 'resize');
    if (locked && !holdsRenderedSize(membership.placement, patch, rendered.get(id))) {
      trace('layout', `affordance ${affordanceId}: resize proposal refused for locked child ${id}`);
      return;
    }
    s.store.assertPlacementPatch(id, patch, locked ? { force: true } : undefined);
    const next = patchedPlacement(membership.placement, patch);
    if (placementEqual(membership.placement, next)) continue;
    const planned = { id, patch, lifecycle: node.lifecycle, hold: locked };
    const control = s.placementControls.get(id);
    if (control) notices.push({ ...planned, control });
    else uncontrolled.push(planned);
  }
  const commitState = prepareState?.();
  const mayArrange = () => !s.destroyed && isCurrent() && !s.store.isLocked(s.parentId, 'arrange');
  const resizeLocked = (id: NodeId, patch: Record<string, unknown>) =>
    ('size' in patch || 'share' in patch || 'span' in patch) && s.store.isLocked(id, 'resize');
  const validResize = ({ id, patch, lifecycle }: PlannedPlacement) => {
    if (!resizeLocked(id, patch)) return true;
    const membership = currentMembership(id, lifecycle);
    return !membership || holdsRenderedSize(membership.placement, patch, rendered.get(id));
  };
  const canStart = () =>
    mayArrange() && uncontrolled.every(validResize) && notices.every(validResize);
  const write = () => {
    // Freeze the validated resize decisions before placement observers run.
    const writes = uncontrolled.map((planned) => ({
      ...planned,
      hold: resizeLocked(planned.id, planned.patch),
    }));
    for (const planned of writes) {
      const { id, patch, hold, lifecycle } = planned;
      if (s.destroyed || !isCurrent()) return;
      if (!currentMembership(id, lifecycle)) continue;
      const control = atomic ? undefined : s.placementControls.get(id);
      if (control) {
        notices.push({ ...planned, control });
        continue;
      }
      s.store.patchPlacement(id, patch, { force: true });
      atomicWrites?.set(id, lifecycle);
      if (!hold && ('size' in patch || 'share' in patch)) written?.add(id);
      if (hold) held?.add(id);
    }
    commitState?.();
  };
  let started = false;
  if (atomic) {
    // A controlled placement can change asynchronously or reject a request.
    // The order change requires every holding write to land in this transaction.
    if (notices.length > 0) return;
    s.store.transact(() => {
      if (
        !canStart() ||
        uncontrolled.some(
          ({ id, lifecycle }) => s.placementControls.has(id) || !currentMembership(id, lifecycle),
        )
      )
        return;
      started = true;
      atomic(write);
    }, affordanceId);
    if (!started || s.destroyed || !isCurrent()) return;
    for (const [id, lifecycle] of atomicWrites ?? []) {
      if (s.destroyed || !isCurrent()) return;
      const membership = currentMembership(id, lifecycle);
      if (membership) {
        s.placementControls.get(id)?.commit(membership.placement, {
          affordanceId,
          parentId: s.parentId,
        });
      }
    }
    return;
  } else {
    const commit = () => {
      if (!canStart()) return;
      started = true;
      write();
    };
    if (uncontrolled.length > 1 || (uncontrolled.length === 1 && commitState)) {
      s.store.transact(commit, affordanceId);
    } else commit();
  }
  if (!started) return;
  for (const { id, control, patch, hold, lifecycle } of notices) {
    if (!mayArrange()) return;
    if (s.placementControls.get(id) !== control) continue;
    const membership = currentMembership(id, lifecycle);
    if (!membership) continue;
    const resizing = 'size' in patch || 'share' in patch;
    const locked = (resizing || 'span' in patch) && s.store.isLocked(id, 'resize');
    if (locked && !(hold && holdsRenderedSize(membership.placement, patch, rendered.get(id)))) {
      continue;
    }
    const next = patchedPlacement(membership.placement, patch);
    if (placementEqual(membership.placement, next)) continue;
    control.commit(next, { affordanceId, parentId: s.parentId });
    if (hold) held?.add(id);
    else if (resizing) written?.add(id);
  }
}
