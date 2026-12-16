import type { Affordance, AffordanceBury, AffordanceReveal } from '../layout-types.js';
import type { NodeHints, NodeId } from '../node.js';
import type { MutateOptions, Store } from '../store/index.js';
import { trace } from '../trace.js';
import { DEFER_PLACEMENT_OWNERS } from './placement-proposal.js';

/** Main-axis pixels past the clamp before a seam arms, when a strategy names
 *  no threshold of its own. */
export const DEFAULT_BURY_THRESHOLD = 24;

/** Main-axis thickness of a seam, and of the handle over a hidden pane. */
export const SEAM_SIZE = 4;

/** The bury an affordance declares, read from the `join` key it was called
 *  until 3.0 when a custom strategy still emits that. */
export function buryOf(affordance: Affordance): AffordanceBury | undefined {
  return affordance.bury ?? affordance.join;
}

/** Input to {@link trackBury}: the seam's current overshoot and the rules for
 *  whether the node it would destroy may be destroyed.
 *  @group Layout */
export interface TrackBuryInput {
  bury: AffordanceBury;
  /** Overshoot accumulated so far this gesture; 0 when it began. */
  overshoot: number;
  /** Main-axis travel this move asked for. */
  delta: number;
  /** Main-axis travel still available in the direction of this move. When
   *  absent, overshoot starts only once the seam already reports that bound. */
  travelToEnd?: number;
  /** Whether the affordance is pinned at each end, from `bounds`. */
  atMin: boolean;
  atMax: boolean;
  /** Whether this node may be destroyed. Injected rather than read from a
   *  store so the arithmetic stays pure and testable with plain numbers. */
  canDestroy: (id: NodeId | string) => boolean;
}

/** Whether the seam is armed to destroy a node, and which one — what a host
 *  needs to preview the bury before the pointer is released.
 *  @group Layout */
export interface BuryState {
  armed: boolean;
  /**
   * The node at the end of the range being pushed against. A candidate, not a
   * verdict: it is populated whenever the gesture has a direction, so read it
   * only together with `armed`.
   */
  candidateId?: NodeId | string;
  /** Signed distance past the clamp. Feed it back as `overshoot` next move. */
  overshoot: number;
}

/**
 * Whether a seam gesture has been pushed far enough past its clamp to destroy
 * something on release, and what.
 *
 * A reducer over one move at a time: the caller keeps the returned `overshoot`
 * and hands it back with the next delta. The part of a move that crosses
 * its bound counts as overshoot even when the seam was free at the start.
 *
 * @group Layout
 */
export function trackBury(input: TrackBuryInput): BuryState {
  const { overshoot, delta } = input;
  // Pinned at both ends is the container being too small for its panes' floors,
  // not a push against one, so no move in either direction is overshoot.
  if (input.atMin && input.atMax) return { armed: false, overshoot: 0 };
  const pinned = delta > 0 ? input.atMax : delta < 0 ? input.atMin : false;
  const remaining = pinned ? 0 : (input.travelToEnd ?? Infinity);
  const excess = Math.sign(delta) * Math.max(0, Math.abs(delta) - remaining);
  let next: number;
  if (excess !== 0) {
    // Once a move reaches the opposite clamp, its excess belongs to that end.
    next = overshoot * excess > 0 ? overshoot + excess : excess;
  } else if (overshoot === 0) {
    next = 0;
  } else {
    // Unpinned travel can give the push back but never add to it.
    const unwound = overshoot + delta;
    if (Math.sign(unwound) !== Math.sign(overshoot)) next = 0;
    else if (Math.abs(unwound) < Math.abs(overshoot)) next = unwound;
    else next = overshoot;
  }
  const candidateId = next > 0 ? input.bury.atMax : next < 0 ? input.bury.atMin : undefined;
  if (candidateId === undefined) return { armed: false, overshoot: next };
  const armed = Math.abs(next) > input.bury.threshold && input.canDestroy(candidateId);
  return { armed, candidateId, overshoot: next };
}

/** Input to {@link trackReveal}.
 *  @group Layout */
export interface TrackRevealInput {
  reveal: AffordanceReveal;
  /** Travel accumulated so far this gesture; 0 when it began. */
  travel: number;
  /** Main-axis travel this move asked for. */
  delta: number;
}

/** Whether a reveal handle is armed to show its pane.
 *  @group Layout */
export interface RevealState {
  armed: boolean;
  /** Signed travel the way the pane opens. Feed it back as `travel` next move. */
  travel: number;
}

/**
 * Whether a handle over a hidden pane has been dragged far enough the way the
 * pane opens to show it on release. A reducer over one move at a time, like
 * {@link trackBury}.
 *
 * @group Layout
 */
export function trackReveal(input: TrackRevealInput): RevealState {
  const { direction, threshold } = input.reveal;
  const along = Math.max(0, (input.travel + input.delta) * direction);
  return { armed: along > threshold, travel: along === 0 ? 0 : along * direction };
}

/** The row's pane sizes as a seam gesture found them. See {@link captureSeam}.
 *  @group Layout */
export type SeamCapture = ReadonlyMap<NodeId, { size?: unknown; share?: unknown }>;

/** The placement keys a seam writes. */
const SIZE_KEYS = ['size', 'share'] as const;

function isRootSize(value: unknown): value is NonNullable<NodeHints['size']> {
  return (
    typeof value === 'object' &&
    value !== null &&
    (!('w' in value) || value.w === undefined || typeof value.w === 'number') &&
    (!('h' in value) || value.h === undefined || typeof value.h === 'number')
  );
}

/**
 * Record the sizes of every pane in the row a seam resizes, before the gesture
 * writes any. {@link commitBury} restores them when it hides a pane, so the row
 * comes back as it was when that pane is shown again. Take one when the gesture
 * begins: on pointer down, or on the first key press of a keyboard gesture.
 *
 * A workspace seam lies between roots, which have no row and no placement; for
 * those the capture holds each root's `hints.size` under `size`.
 *
 * @group Layout
 */
export function captureSeam(store: Store, affordance: Affordance): SeamCapture {
  const out = new Map<NodeId, { size?: unknown; share?: unknown }>();
  const first = affordance.affects?.[0] ?? affordance.childId;
  const parentId = first ? store.getNodeTruth(first as NodeId)?.membership?.parentId : undefined;
  if (!parentId) {
    for (const id of affordance.affects ?? []) {
      const node = store.getNodeTruth(id as NodeId);
      if (!node || node.membership) continue;
      out.set(node.id, node.hints?.size === undefined ? {} : { size: node.hints.size });
    }
    return out;
  }
  for (const id of store.getNodeTruth(parentId)?.container?.childOrder ?? []) {
    const placement = store.getNodeTruth(id)?.membership?.placement ?? {};
    const kept: { size?: unknown; share?: unknown } = {};
    for (const k of SIZE_KEYS) if (k in placement) kept[k] = placement[k];
    out.set(id, kept);
  }
  return out;
}

type SeamWriter = (id: NodeId, patch: Record<string, unknown>, opts?: MutateOptions) => void;

const coordinatedWriters = new WeakSet<SeamWriter>();

/** Identify a host writer that defers placement owners when restoring seam sizes. */
export function coordinatedSeamWriter(write: SeamWriter): SeamWriter {
  coordinatedWriters.add(write);
  return write;
}

/**
 * Carry out an armed bury on `victimId`, in one transaction. A bury whose
 * `action` is `'hide'` restores the sizes `before` recorded and hides the
 * victim. Placement owners receive restoration requests after the hide.
 * `showNode` later returns the pane at the size it had when the gesture began. Otherwise the victim is unregistered, as `destroyBlockedBy` allowed.
 *
 * With `written`, restore exactly the panes the host resized or handed to a
 * controller. Older callers without a write set compare against store truth.
 * `write` makes the placement changes; a host whose children's placement
 * is controlled passes one that hands them over (`ContainerHost.writePlacement`).
 * `held` lists panes whose rendered sizes the host temporarily pinned during
 * the gesture. Restore those size holds even if their resize locks still apply.
 *
 * @group Layout
 */
export function commitBury(
  store: Store,
  affordance: Affordance,
  victimId: NodeId,
  before?: SeamCapture,
  write?: SeamWriter,
  written?: ReadonlySet<NodeId>,
  held?: ReadonlySet<NodeId>,
): void {
  if (buryOf(affordance)?.action !== 'hide') {
    trace('store', `bury: ${affordance.id} destroys ${victimId}`);
    store.unregisterNode(victimId);
    return;
  }
  const victim = store.getNodeTruth(victimId);
  if (victim?.lifecycle.state !== 'visible' || store.isLocked(victimId, 'hide')) return;
  const hints = new Map<NodeId, NodeHints['size']>();
  const placements = new Map<NodeId, Record<string, unknown>>();
  const holds = new Map<NodeId, Record<string, unknown>>();
  for (const [id, was] of before ?? []) {
    const onlyHeld = held?.has(id) && !written?.has(id);
    if (written && !written.has(id) && !onlyHeld) continue;
    const node = store.getNodeTruth(id);
    if (!node || node.membership?.parentId !== victim.membership?.parentId) continue;
    if (!node.membership) {
      if (was.size === undefined || isRootSize(was.size)) {
        if (JSON.stringify(node.hints?.size) !== JSON.stringify(was.size)) hints.set(id, was.size);
      }
      continue;
    }
    if (onlyHeld) {
      holds.set(id, { size: was.size });
      continue;
    }
    const patch: Record<string, unknown> = {};
    for (const k of SIZE_KEYS) {
      if (written || JSON.stringify(node.membership.placement[k]) !== JSON.stringify(was[k])) {
        patch[k] = was[k];
      }
    }
    if (Object.keys(patch).length > 0) placements.set(id, patch);
  }
  const parent = victim.membership?.parentId;
  const restoreIds = [...hints.keys(), ...placements.keys()];
  const identities = new Map(
    [...restoreIds, ...holds.keys()].map((id) => [id, store.getNodeTruth(id)?.lifecycle]),
  );
  const stillHere = (id: NodeId) => {
    const node = store.getNodeTruth(id);
    return (
      node !== undefined &&
      node.lifecycle === identities.get(id) &&
      node.lifecycle.state !== 'destroyed' &&
      node.membership?.parentId === parent
    );
  };
  const stillVisible = () => {
    const node = store.getNodeTruth(victimId);
    return (
      node?.lifecycle === victim.lifecycle &&
      node.lifecycle.state === 'visible' &&
      node.membership?.parentId === parent
    );
  };
  const locked = () => restoreIds.some((id) => stillHere(id) && store.isLocked(id, 'resize'));
  if (locked() || (parent !== undefined && store.isLocked(parent, 'arrange'))) return;
  const deferred: (() => void)[] = [];
  const restore: SeamWriter = write ?? ((id, patch, opts) => store.patchPlacement(id, patch, opts));
  const beforeHide = !write || coordinatedWriters.has(write);
  store.transact(() => {
    if (
      !stillVisible() ||
      (parent !== undefined && store.isLocked(parent, 'arrange')) ||
      store.isLocked(victimId, 'hide') ||
      locked()
    ) {
      return;
    }
    for (const [id, size] of hints) {
      if (stillHere(id)) store.setHints(id, { size });
    }
    const options = { force: true, [DEFER_PLACEMENT_OWNERS]: deferred };
    if (beforeHide) {
      for (const [id, patch] of [...placements, ...holds]) {
        if (stillHere(id)) restore(id, patch, options);
      }
    }
    if (stillVisible()) {
      trace('store', `bury: ${affordance.id} hides ${victimId}`);
      store.hideNode(victimId, { force: true });
    }
    if (!beforeHide) {
      // A legacy writer can be an owner itself and must run after the hide.
      for (const [id, patch] of [...placements, ...holds]) {
        deferred.push(() => {
          if (stillHere(id)) restore(id, patch, { force: true });
        });
      }
    }
    let failure: { error: unknown } | undefined;
    for (const notify of deferred) {
      try {
        notify();
      } catch (error) {
        failure ??= { error };
      }
    }
    if (failure) throw failure.error;
  }, 'seam-hide');
}

/**
 * Carry out an armed reveal: show the hidden node `affordance.reveal` names, in
 * one transaction. It returns at the size it was hidden with. An affordance
 * that reveals nothing is left alone.
 *
 * @group Layout
 */
export function commitReveal(store: Store, affordance: Affordance): void {
  const id = affordance.reveal?.id as NodeId | undefined;
  const hidden = id === undefined ? undefined : store.getNodeTruth(id);
  if (id === undefined || hidden?.lifecycle.state !== 'hidden') return;
  const parent = hidden.membership?.parentId;
  store.transact(() => {
    const live = store.getNodeTruth(id);
    if (
      live?.lifecycle !== hidden.lifecycle ||
      live.lifecycle.state !== 'hidden' ||
      live.membership?.parentId !== parent ||
      (parent !== undefined && store.isLocked(parent, 'arrange'))
    )
      return;
    trace('store', `reveal: ${affordance.id} shows ${id}`);
    store.showNode(id);
  }, 'seam-show');
}

/** @deprecated Renamed {@link DEFAULT_BURY_THRESHOLD}; removed in 3.0. */
export const DEFAULT_JOIN_THRESHOLD = DEFAULT_BURY_THRESHOLD;
/** @deprecated Renamed {@link BuryState}; removed in 3.0. */
export type JoinState = BuryState;
/** @deprecated Renamed {@link TrackBuryInput}, whose `join` is now `bury`; removed in 3.0. */
export type TrackJoinInput = Omit<TrackBuryInput, 'bury'> & { join: AffordanceBury };
/** @deprecated Renamed {@link trackBury}; removed in 3.0. */
export function trackJoin({ join, ...rest }: TrackJoinInput): BuryState {
  return trackBury({ ...rest, bury: join });
}
/** @deprecated Renamed {@link commitBury}; removed in 3.0. */
export const commitJoin = commitBury;
