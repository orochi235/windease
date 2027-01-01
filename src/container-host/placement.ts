import {
  answersPlacementOffer,
  type DragLog,
  dragResized,
  handOff,
  logPlacement,
  releasePlacementHandoff,
  TRACK_PLACEMENT_OFFER,
} from '../drag-log.js';
import {
  APPLY_ATOMIC_PLACEMENT,
  type AtomicPlacementProposals,
  DEFER_PLACEMENT_OWNERS,
  type DeferredPlacementOptions,
  HAND_OFF_COMMITTED_PLACEMENT,
  HOLDS_RENDERED,
  type HoldingProposal,
  REFRESH_PLACEMENT_PATCH,
  REQUIRES_UNLOCKED_MOVE,
} from '../layout/placement-proposal.js';
import type { Affordance, PlacedRect, PlacementProposal } from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { samePlacementValue } from '../same-config.js';
import { coreOf, type StoreCore } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import { isResizePatch } from '../store/patches.js';
import { mutate } from '../store/transaction.js';
import { trace } from '../trace.js';
import { placementBinding } from './placement-bindings.js';
import { type HostState, inputsChanged } from './state.js';
import type { PlacementCommit } from './types.js';

/** `affects` carries only real child ids, so a miss resolves to false rather than throwing. */
export function affectsResizeLocked(store: Store, affects: Affordance['affects']): boolean {
  return affects?.some((cid) => store.truth.isLocked(cid as NodeId, 'resize')) === true;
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
    if (!samePlacementValue(a[k], b[k])) return false;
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
  if (s.placementControlsClosed) return () => {};
  const registration = { commit };
  const previous = s.placementControls.get(id);
  if (previous) releasePlacementHandoff(s.store, id, previous);
  s.placementControls.set(id, registration);
  if (!previous && s.store.truth.isLocked(id, 'resize')) inputsChanged(s);
  trace('layout', `registerPlacementControl: ${id} (total: ${s.placementControls.size})`);
  return () => {
    if (s.placementControls.get(id) === registration) {
      s.placementControls.delete(id);
      releasePlacementHandoff(s.store, id, registration);
      if (s.store.truth.isLocked(id, 'resize')) inputsChanged(s);
    }
  };
}

function controlFor(s: HostState, id: NodeId) {
  return s.placementControls.get(id) ?? placementBinding(s.store, s.parentId, id);
}

export function writePlacement(
  s: HostState,
  id: NodeId,
  patch: Record<string, unknown>,
  affordanceId: string,
  opts?: MutateOptions,
): void {
  if (
    s.destroyed ||
    (!opts?.force && s.store.truth.isLocked(s.parentId, 'arrange')) ||
    s.store.truth.getNode(id)?.membership?.parentId !== s.parentId
  )
    return;
  const delivery = opts as
    | (MutateOptions & DeferredPlacementOptions & { [TRACK_PLACEMENT_OFFER]?: DragLog })
    | undefined;
  const deferred = delivery?.[DEFER_PLACEMENT_OWNERS];
  const control = controlFor(s, id);
  if (!control || coreOf(s.store).trial) {
    s.store.patchPlacement(id, patch, opts);
    return;
  }
  const node = s.store.truth.getNode(id)!;
  s.store.assertPlacementPatch(id, patch, opts);
  const notify = () =>
    mutate(coreOf(s.store), () => {
      if (s.destroyed || controlFor(s, id) !== control) return;
      const live = s.store.truth.getNode(id);
      if (live?.lifecycle !== node.lifecycle || live.membership?.parentId !== s.parentId) return;
      const current = delivery?.[REFRESH_PLACEMENT_PATCH]?.(live.membership.placement) ?? patch;
      if (current !== patch && Object.keys(current).length === 0) return;
      const { placement } = s.store.assertPlacementPatch(id, current, opts);
      trace('layout', `placement write diverted to host: ${id} (${affordanceId})`);
      const track = delivery?.[TRACK_PLACEMENT_OFFER];
      const handoff = track && handOff(s.store, live, current, track, control);
      control.commit(patchedPlacement(placement, current), {
        affordanceId,
        parentId: s.parentId,
        ...(handoff?.acknowledge ? { acknowledge: handoff.acknowledge } : {}),
      });
    });
  if (deferred) deferred.push(notify);
  else notify();
}

/** A strategy may pin an indirectly affected pane to the extent it already
 *  renders. Size keys carried over from placement do not change the other axis. */
export function holdsRenderedSize(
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

const PLACEMENTS_REFUSED = Symbol('placements refused');

/**
 * Run the hook, its post-hook checks, and placement writes in one savepoint.
 * A placement refusal takes back the hook's writes before returning to the caller.
 */
export function mutateAffordance<T>(core: StoreCore, run: () => T): T | undefined {
  try {
    return mutate(core, run);
  } catch (error) {
    if (error === PLACEMENTS_REFUSED) return;
    throw error;
  }
}

/** Commit placement and state together before notifying any placement owner. */
export function applyPlacements(
  s: HostState,
  proposals: AtomicPlacementProposals,
  affordanceId: string,
  rendered: (id: NodeId) => PlacedRect | undefined,
  isCurrent: () => boolean,
  fresh: () => boolean,
  written?: Set<NodeId>,
  prepareState?: () => (() => void) | undefined,
  held?: Set<NodeId>,
  log?: DragLog,
): (() => void) | undefined {
  if (s.destroyed || !isCurrent()) throw PLACEMENTS_REFUSED;
  const atomic = proposals[APPLY_ATOMIC_PLACEMENT];
  const moving = proposals[REQUIRES_UNLOCKED_MOVE];
  const notifyNewOwner = atomic || proposals[HAND_OFF_COMMITTED_PLACEMENT];
  const writtenRecords = notifyNewOwner && new Map<NodeId, Node['lifecycle']>();
  const patches = new Map<NodeId, Record<string, unknown>>();
  const holding = new Set<NodeId>();
  for (const proposal of proposals) {
    const { id, patch } = proposal;
    patches.set(id, { ...patches.get(id), ...patch });
    if ((proposal as HoldingProposal)[HOLDS_RENDERED]) holding.add(id);
  }
  /** Record the extent effect of an admitted write. */
  const recordExtent = (
    id: NodeId,
    before: Readonly<Record<string, unknown>>,
    patch: Record<string, unknown>,
  ) => {
    if (!isResizePatch(patch)) return false;
    const hold = holding.has(id) || holdsRenderedSize(before, patch, rendered(id));
    if (!hold) log?.[dragResized].add(id);
    return hold;
  };
  type PlannedPlacement = PlacementProposal & { lifecycle: Node['lifecycle'] };
  const planned: PlannedPlacement[] = [];
  const notices: (PlannedPlacement & { hold: boolean; control: { commit: PlacementCommit } })[] =
    [];
  const currentMembership = (id: NodeId, lifecycle: Node['lifecycle']) => {
    const node = s.store.truth.getNode(id);
    return node?.lifecycle === lifecycle && node.membership?.parentId === s.parentId
      ? node.membership
      : undefined;
  };
  for (const [id, patch] of patches) {
    const node = s.store.truth.getNode(id);
    if (!node || node.membership?.parentId !== s.parentId) throw PLACEMENTS_REFUSED;
    const { membership } = node;
    const locked = isResizePatch(patch) && s.store.truth.isLocked(id, 'resize');
    if (locked && !holdsRenderedSize(membership.placement, patch, rendered(id))) {
      trace('layout', `affordance ${affordanceId}: resize proposal refused for locked child ${id}`);
      throw PLACEMENTS_REFUSED;
    }
    s.store.assertPlacementPatch(id, patch, locked ? { force: true } : undefined);
    planned.push({ id, patch, lifecycle: node.lifecycle });
  }
  const commitState = prepareState?.();
  const mayArrange = () =>
    !s.destroyed && isCurrent() && !s.store.truth.isLocked(s.parentId, 'arrange');
  const resizeLocked = (id: NodeId, patch: Record<string, unknown>) =>
    isResizePatch(patch) && s.store.truth.isLocked(id, 'resize');
  const deliverNotices = () => {
    for (const { id, control, patch, hold, lifecycle } of notices) {
      if (s.destroyed) return;
      if (controlFor(s, id) !== control) continue;
      const membership = currentMembership(id, lifecycle);
      if (!membership) continue;
      const resizing = isResizePatch(patch);
      const locked = resizing && s.store.truth.isLocked(id, 'resize');
      if (locked && !(hold && holdsRenderedSize(membership.placement, patch, rendered(id)))) {
        continue;
      }
      const next = patchedPlacement(membership.placement, patch);
      if (placementEqual(membership.placement, next)) continue;
      if (coreOf(s.store).trial) {
        s.store.patchPlacement(id, patch, locked ? { force: true } : undefined);
        continue;
      }
      const handoff = log && handOff(s.store, { id, lifecycle, membership }, patch, log, control);
      const acknowledge = handoff?.acknowledge;
      control.commit(next, {
        affordanceId,
        parentId: s.parentId,
        ...(acknowledge ? { acknowledge } : {}),
      });
      if (handoff && acknowledge && !handoff.answer) {
        const after = currentMembership(id, lifecycle)?.placement;
        if (after && answersPlacementOffer(patch, membership.placement, after)) acknowledge(after);
      }
      if (hold) held?.add(id);
      else if (resizing) written?.add(id);
      if (log && handoff)
        logPlacement(log, id, lifecycle, membership.placement, patch, {
          handoff,
          hold: recordExtent(id, membership.placement, patch),
        });
    }
  };
  let started = false;
  const commit = () => {
    if (!mayArrange() || !fresh() || (moving && s.store.truth.isLocked(moving, 'move'))) return;
    const writes: (PlannedPlacement & { hold: boolean })[] = [];
    for (const entry of planned) {
      const { id, patch, lifecycle } = entry;
      const membership = currentMembership(id, lifecycle);
      if (!membership) return;
      const hold = resizeLocked(id, patch);
      if (hold && !holdsRenderedSize(membership.placement, patch, rendered(id))) return;
      if (placementEqual(membership.placement, patchedPlacement(membership.placement, patch)))
        continue;
      const control = controlFor(s, id);
      if (control) {
        if (atomic || hold) return;
        notices.push({ ...entry, hold, control });
      } else writes.push({ ...entry, hold });
    }
    const write = () => {
      started = true;
      // Once admitted, listeners cannot split the batch by changing its strategy or locks.
      for (const { id, patch, hold, lifecycle } of writes) {
        const before = currentMembership(id, lifecycle)?.placement;
        if (!before) continue;
        s.store.patchPlacement(id, patch, { force: true });
        if (log)
          logPlacement(log, id, lifecycle, before, patch, {
            hold: recordExtent(id, before, patch),
          });
        if (writtenRecords) writtenRecords.set(id, lifecycle);
        if (!hold && isResizePatch(patch)) written?.add(id);
        if (hold) held?.add(id);
      }
      commitState?.();
    };
    if (atomic) {
      atomic(write);
      return;
    }
    write();
    deliverNotices();
  };
  if (notifyNewOwner || planned.length > 1 || (planned.length === 1 && commitState)) {
    s.store.transact(commit, affordanceId);
  } else commit();
  if (!started) throw PLACEMENTS_REFUSED;
  if (!writtenRecords) return;
  return () => {
    for (const [id, lifecycle] of writtenRecords) {
      if (s.destroyed) return;
      const membership = currentMembership(id, lifecycle);
      if (membership) {
        controlFor(s, id)?.commit(membership.placement, {
          affordanceId,
          parentId: s.parentId,
        });
      }
    }
  };
}
