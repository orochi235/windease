import {
  type DragLog,
  dragPanes,
  releaseDragHandoffs,
  restoreDrag,
  withNewerValues,
} from '../drag-log.js';
import type { Affordance, AffordanceBury, AffordanceReveal } from '../layout-types.js';
import { destroyBlockedBy } from '../lock.js';
import type { Node, NodeHints, NodeId } from '../node.js';
import { samePlacementValue } from '../same-config.js';
import type { MutateOptions, Store } from '../store/index.js';
import { RESIZE_PLACEMENT_KEYS as SIZE_KEYS } from '../store/patches.js';
import { trace } from '../trace.js';
import {
  DEFER_PLACEMENT_OWNERS,
  type DeferredPlacementOptions,
  REFRESH_PLACEMENT_PATCH,
} from './placement-proposal.js';

/** Main-axis pixels past the clamp before a seam arms, when a strategy names
 *  no threshold of its own. */
export const DEFAULT_BURY_THRESHOLD = 24;

/** Main-axis thickness of a seam, and of the handle over a hidden pane. */
export const SEAM_SIZE = 4;

/** The roots a workspace seam's drag may write besides the one it sizes. */
export const SEAM_SIBLINGS = Symbol('seamSiblings');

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

function permitsFixedPush(
  { atMin, atMax }: { atMin?: boolean; atMax?: boolean },
  bury: AffordanceBury,
): boolean {
  return !atMin || !atMax || bury.pushAtFixedExtent === true;
}

export function isBuryEndpoint(
  bounds: Affordance['bounds'],
  bury: AffordanceBury | undefined,
  victim: NodeId,
): boolean {
  return (
    !!bounds &&
    !!bury &&
    permitsFixedPush(bounds, bury) &&
    ((bounds.atMin && victim === bury.atMin) || (bounds.atMax && victim === bury.atMax))
  );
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
  // Coincident bounds need the layout's confirmation that a push is available.
  if (!permitsFixedPush(input, input.bury)) return { armed: false, overshoot: 0 };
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

/** @internal Keyboard activation has no travel sample. */
export function permitsRevealTravel(reveal: TrackRevealInput['reveal'], travel?: number): boolean {
  return travel === undefined || travel * reveal.direction > reveal.threshold;
}

/**
 * Whether a handle over a hidden pane has been dragged far enough the way the
 * pane opens to show it on release. A reducer over one move at a time, like
 * {@link trackBury}.
 *
 * @group Layout
 */
export function trackReveal(input: TrackRevealInput): RevealState {
  const { direction } = input.reveal;
  const along = Math.max(0, (input.travel + input.delta) * direction);
  const travel = along === 0 ? 0 : along * direction;
  return { armed: permitsRevealTravel(input.reveal, travel), travel };
}

/** The row's pane sizes as a seam gesture found them. See {@link captureSeam}.
 *  @group Layout */
export type SeamCapture = ReadonlyMap<NodeId, Partial<Record<(typeof SIZE_KEYS)[number], unknown>>>;

// Hiding a pane restores the axes a strip seam owns.
const BURY_SIZE_KEYS = ['size', 'share'] as const;
const restorationSources = new WeakMap<
  SeamCapture,
  { captured: SeamCapture; logs: readonly DragLog[] }
>();
const capturedNodes = new WeakMap<SeamCapture, Map<NodeId, Node>>();

const asAxes = (value: unknown): Record<string, unknown> =>
  typeof value === 'number'
    ? { w: value, h: value }
    : value && typeof value === 'object' && !Array.isArray(value)
      ? { ...value }
      : {};

/** The axis a seam's drag resizes, or undefined for a handle that resizes both. */
function resizedAxis({ kind }: Affordance): 'w' | 'h' | undefined {
  return kind === 'resize-x' ? 'w' : kind === 'resize-y' ? 'h' : undefined;
}

function restoredAxis(current: unknown, prior: unknown, axis: 'w' | 'h' | undefined) {
  if (axis === undefined) return prior;
  const other = axis === 'w' ? 'h' : 'w';
  const next = asAxes(current);
  const value = asAxes(prior)[axis];
  if (typeof prior === 'number' && next[other] === prior) return prior;
  if (value === undefined) delete next[axis];
  else next[axis] = value;
  return Object.keys(next).length > 0 ? next : undefined;
}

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
  const first = affordance.affects?.[0] ?? affordance.childId;
  const parentId = first ? store.truth.getNode(first as NodeId)?.membership?.parentId : undefined;
  return captureSeamInParent(store, affordance, parentId);
}

/** @internal Capture a gesture's row even when the first affected pane has left it. */
export function captureSeamInParent(
  store: Store,
  affordance: Affordance,
  parentId: NodeId | undefined,
): SeamCapture {
  const out = new Map<NodeId, Partial<Record<(typeof SIZE_KEYS)[number], unknown>>>();
  const nodes = new Map<NodeId, Node>();
  capturedNodes.set(out, nodes);
  const first = affordance.affects?.[0] ?? affordance.childId;
  if (!parentId) {
    const siblings = (affordance as { [SEAM_SIBLINGS]?: ReadonlySet<NodeId> })[SEAM_SIBLINGS];
    const affected = affordance.affects?.length ? affordance.affects : first ? [first] : [];
    for (const id of [...affected, ...(siblings ?? [])]) {
      const node = store.truth.getNode(id as NodeId);
      if (!node || node.membership) continue;
      nodes.set(node.id, node);
      out.set(node.id, node.hints?.size === undefined ? {} : { size: node.hints.size });
    }
    return out;
  }
  for (const id of store.truth.getNode(parentId)?.container?.childOrder ?? []) {
    const node = store.truth.getNode(id);
    if (!node?.membership) continue;
    nodes.set(id, node);
    const placement = node.membership.placement;
    const kept: Partial<Record<(typeof SIZE_KEYS)[number], unknown>> = {};
    for (const k of SIZE_KEYS) if (k in placement) kept[k] = placement[k];
    out.set(id, kept);
  }
  return out;
}

/**
 * @internal What {@link commitBury} should restore of `before`: the sizes the gesture still owns,
 * by the rule a canceled drag undoes them by. Any other size a pane holds now stays.
 */
export function restorableSeam(
  store: Store,
  affordance: Affordance,
  before: SeamCapture,
  logs: readonly DragLog[],
): SeamCapture {
  const axis = resizedAxis(affordance);
  const along = (value: unknown) => (axis === undefined ? value : asAxes(value)[axis]);
  const out = new Map(before);
  for (const [id, was] of before) {
    const node = store.truth.getNode(id);
    if (node) out.set(id, withNewerValues(node, was, logs, BURY_SIZE_KEYS, along));
  }
  const nodes = capturedNodes.get(before);
  let identities = nodes;
  for (const log of logs) {
    for (const [id, pane] of log[dragPanes]) {
      if (before.has(id) || out.has(id) || !pane.hint) continue;
      const node = store.truth.getNode(id);
      if (!node || node.membership || node.lifecycle !== pane.lifecycle) continue;
      out.set(id, withNewerValues(node, { size: undefined as unknown }, logs, ['size'], along));
      if (!identities || identities === nodes) identities = new Map(nodes);
      identities.set(id, node);
    }
  }
  if (identities) capturedNodes.set(out, identities);
  restorationSources.set(out, { captured: before, logs });
  return out;
}

/**
 * Put back the sizes {@link captureSeam} recorded, in one transaction, for a host
 * whose own seam was canceled mid-drag. The built-in handle does this itself.
 * A pane that has since been replaced or moved elsewhere is left alone. Returns
 * false, changing nothing, when a lock taken since the capture forbids it.
 *
 * `write` makes the placement changes, as it does for {@link commitBury}.
 * Pass the gesture's log to undo only its writes and preserve application changes.
 *
 * @group Layout
 */
export function restoreSeam(
  store: Store,
  before: SeamCapture,
  write?: SeamWriter,
  log?: DragLog,
): boolean {
  const nodes = capturedNodes.get(before);
  if (log) {
    const parent = nodes?.values().next().value?.membership?.parentId;
    try {
      return restoreDrag(store, parent, log, write);
    } finally {
      releaseDragHandoffs(store, log);
    }
  }

  const live = (id: NodeId) => {
    const node = store.truth.getNode(id);
    const then = nodes?.get(id);
    return node &&
      (!then ||
        (then.lifecycle === node.lifecycle &&
          then.membership?.parentId === node.membership?.parentId))
      ? node
      : undefined;
  };
  const hints: [NodeId, NodeHints['size']][] = [];
  const placements: NodeId[] = [];
  for (const [id, was] of before) {
    const node = live(id);
    if (!node) continue;
    const membership = node.membership;
    if (!membership) {
      const { size } = was;
      if ((size !== undefined && !isRootSize(size)) || samePlacementValue(node.hints?.size, size))
        continue;
      hints.push([id, size]);
    } else {
      if (!SIZE_KEYS.some((key) => !samePlacementValue(membership.placement[key], was[key])))
        continue;
      if (store.truth.isLocked(membership.parentId, 'arrange')) return false;
      placements.push(id);
    }
    // A pane locked all along was only held at the size it was drawn at.
    if (!nodes?.get(id)?.lock?.resize && store.truth.isLocked(id, 'resize')) return false;
  }
  if (hints.length + placements.length === 0) return true;
  trace('layout', `seam canceled: put back [${[...hints.map(([id]) => id), ...placements]}]`);
  store.transact(() => {
    for (const [id, size] of hints) {
      const node = live(id);
      if (node && !node.membership && !samePlacementValue(node.hints?.size, size))
        store.setHints(id, { size });
    }
    const put: SeamWriter = write ?? ((id, patch, opts) => store.patchPlacement(id, patch, opts));
    for (const id of placements) {
      const membership = live(id)?.membership;
      if (!membership) continue;
      const was = before.get(id)!;
      const patch: Record<string, unknown> = {};
      for (const key of SIZE_KEYS)
        if (!samePlacementValue(membership.placement[key], was[key])) patch[key] = was[key];
      if (Object.keys(patch).length > 0) put(id, patch, { force: true });
    }
  }, 'seam-cancel');
  return true;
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
 * Returns false when the action is refused.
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
): boolean {
  const bury = affordance.bury;
  if (!bury || (bury.atMin !== victimId && bury.atMax !== victimId)) return false;
  const victim = store.truth.getNode(victimId);
  if (victim?.lifecycle.state !== 'visible') return false;
  const parent = victim.membership?.parentId;
  const nodes = before && capturedNodes.get(before);
  const capturedVictim = nodes?.get(victimId);
  if (
    capturedVictim &&
    (capturedVictim.lifecycle !== victim.lifecycle ||
      capturedVictim.membership?.parentId !== parent)
  )
    return false;
  const participants = [
    ...(affordance.resizeParticipants ?? affordance.affects ?? []),
    affordance.childId,
    bury.atMin,
    bury.atMax,
  ];
  for (const id of participants) {
    if (id === undefined || id === victimId) continue;
    const pane = store.truth.getNode(id as NodeId);
    if (!pane || pane.membership?.parentId !== parent) return false;
  }
  if (parent !== undefined && store.truth.isLocked(parent, 'arrange')) return false;
  if (bury.action !== 'hide') {
    if (destroyBlockedBy(store.truth, victimId) !== null) return false;
    trace('store', `bury: ${affordance.id} destroys ${victimId}`);
    store.unregisterNode(victimId);
    return true;
  }
  if (store.truth.isLocked(victimId, 'hide')) return false;
  const axis = resizedAxis(affordance);
  const along = (value: unknown) => (axis === undefined ? value : asAxes(value)[axis]);
  const source = before && restorationSources.get(before);
  const hints = new Map<NodeId, NodeHints['size']>();
  type Patches = (placement: Record<string, unknown>) => Record<string, unknown>;
  const placements = new Map<NodeId, Patches>();
  const holds = new Map<NodeId, Patches>();
  const identities = new Map<NodeId, Node['lifecycle']>();
  for (const [id, was] of before ?? []) {
    const onlyHeld = held?.has(id) && !written?.has(id);
    if (written && !written.has(id) && !onlyHeld) continue;
    const node = store.truth.getNode(id);
    if (
      !node ||
      node.membership?.parentId !== parent ||
      (nodes && nodes.get(id)?.lifecycle !== node.lifecycle)
    )
      continue;
    identities.set(id, node.lifecycle);
    if (!node.membership) {
      const size = restoredAxis(node.hints?.size, was.size, axis);
      if (size === undefined || isRootSize(size)) {
        if (!samePlacementValue(node.hints?.size, size)) hints.set(id, size);
      }
      continue;
    }
    const starting = node.membership.placement;
    const captured = source?.captured.get(id);
    const patch: Patches = (placement) => {
      const live = source && captured && store.truth.getNode(id);
      const prior =
        live && source && captured
          ? withNewerValues(live, captured, source.logs, BURY_SIZE_KEYS, along)
          : was;
      const edits: Record<string, unknown> = {};
      for (const k of BURY_SIZE_KEYS) {
        if (onlyHeld && k !== 'size') continue;
        const current = placement[k];
        const owned = live || samePlacementValue(along(current), along(starting[k]));
        const value = owned ? restoredAxis(current, prior[k], axis) : current;
        if (onlyHeld || written || !samePlacementValue(current, value)) edits[k] = value;
      }
      return edits;
    };
    if (onlyHeld) {
      holds.set(id, patch);
      continue;
    }
    if (Object.keys(patch(node.membership.placement)).length > 0) placements.set(id, patch);
  }
  const restoreIds = [...hints.keys(), ...placements.keys()];
  if (restoreIds.some((id) => store.truth.isLocked(id, 'resize'))) return false;
  const deferred: (() => void)[] = [];
  const restore: SeamWriter = write ?? ((id, patch, opts) => store.patchPlacement(id, patch, opts));
  const beforeHide = !write || coordinatedWriters.has(write);
  const stillHere = (id: NodeId) => {
    const live = store.truth.getNode(id);
    return live?.lifecycle === identities.get(id) && live?.membership?.parentId === parent
      ? live
      : undefined;
  };
  store.transact(() => {
    for (const [id, size] of hints) {
      if (stillHere(id)) store.setHints(id, { size });
    }
    for (const [id, patch] of [...placements, ...holds]) {
      const apply = () => {
        const placement = stillHere(id)?.membership?.placement;
        if (!placement) return;
        const options: MutateOptions & DeferredPlacementOptions = {
          force: true,
          [DEFER_PLACEMENT_OWNERS]: deferred,
          [REFRESH_PLACEMENT_PATCH]: patch,
        };
        restore(id, patch(placement), options);
      };
      if (beforeHide) apply();
      else {
        // A legacy writer may notify an owner immediately.
        deferred.push(apply);
      }
    }
    trace('store', `bury: ${affordance.id} hides ${victimId}`);
    store.hideNode(victimId, { force: true });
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
  return true;
}

/**
 * Carry out an armed reveal: show the hidden node `affordance.reveal` names, in
 * one transaction. It returns at the size it was hidden with. An affordance
 * that reveals nothing is left alone. A host can pass the handle's parent and
 * the target's lifecycle captured on press to reject stale handles.
 *
 * @group Layout
 */
export function commitReveal(
  store: Store,
  affordance: Affordance,
  parentId?: NodeId,
  lifecycle?: Node['lifecycle'],
): void {
  const id = affordance.reveal?.id as NodeId | undefined;
  const hidden = id === undefined ? undefined : store.truth.getNode(id);
  if (id === undefined || hidden?.lifecycle.state !== 'hidden') return;
  const parent = hidden.membership?.parentId;
  if (parentId !== undefined && parent !== parentId) return;
  if (lifecycle !== undefined && hidden.lifecycle !== lifecycle) return;
  if (parent !== undefined && store.truth.isLocked(parent, 'arrange')) return;
  store.transact(() => {
    const live = store.truth.getNode(id);
    if (
      live?.lifecycle !== hidden.lifecycle ||
      live.lifecycle.state !== 'hidden' ||
      live.membership?.parentId !== parent ||
      (parent !== undefined && store.truth.isLocked(parent, 'arrange'))
    )
      return;
    trace('store', `reveal: ${affordance.id} shows ${id}`);
    store.showNode(id);
  }, 'seam-show');
}
