import type { NodeId } from '../../node.js';
import type { Store } from '../../store/index.js';
import type { TrialTruth } from '../../store/view.js';
import { trace } from '../../trace.js';
import { isStoreOrderCommit } from '../controlledOrder.js';
import { orderIndexOfSeam } from '../seamIndex.js';
import { acceptTrialOf } from './accept/trial.js';
import { dockingFromFor } from './tree.js';
import type { DropCandidate, DropWorld } from './types.js';

/**
 * The seam a drop asked for at `seam` in `targetId` lands at, read from a
 * trial of the drop: pinned children keep their slots and a departure can
 * prune or unsplit a group here. Reported on the hover, so the insertion
 * preview shows the slot the drop takes, not one a pin refuses. Pins hold
 * `childOrder` slots, so `insertOrder` is the order the trial leaves and the
 * seam is counted back in the children it leaves rendered.
 */
export function landingPreviewFor(
  world: DropWorld,
  dragging: NodeId,
  drop: DropCandidate,
): DropCandidate {
  const { targetId, asked: seam, intent } = drop;
  if (drop.tear || (intent && intent.kind !== 'insert')) return drop;
  const { store } = world;
  const destination = store.truth.getNode(targetId);
  const container = destination?.container;
  const order = container?.childOrder;
  if (!destination || !order) return drop;
  const local = store.truth.getNode(dragging)?.membership?.parentId === targetId;
  const pinned = (id: NodeId) =>
    container?.allowsPinning && store.truth.getPinnedIndex(id) !== null;
  const published = store.published.getNode(targetId)?.container?.childOrder;
  const synchronized = published === order;
  // A synchronized local reorder can keep its requested seam when no pin,
  // host order commit or docking arrival can change it.
  const commit = world.orderControls.get(targetId);
  if (
    local &&
    synchronized &&
    !(commit && isStoreOrderCommit(commit)) &&
    !pinned(dragging) &&
    !order.some(pinned) &&
    !dockingFromFor(world, dragging, targetId)
  )
    return drop;
  const outcome = landingOutcome(world, dragging, drop);
  if (!outcome) return drop;
  const { reader: landing, touched } = outcome;
  const insertOrder = landing.getNode(targetId)?.container?.childOrder;
  if (
    !insertOrder ||
    landing.getNode(dragging)?.membership?.parentId !== targetId ||
    shownByDrop(store, landing, dragging) === false
  ) {
    const { insertIndex: _index, insertOrder: _order, intent: _intent, ...withoutSeam } = drop;
    return withoutSeam;
  }
  const incumbents = (published ?? order).filter((id) => id !== dragging);
  const asked =
    seam === undefined ? incumbents.length : orderIndexOfSeam(store, targetId, dragging, seam);
  const at = Math.max(0, Math.min(asked, incumbents.length));
  const mounted = synchronized ? undefined : new Set(published);
  const drawnOrder = !mounted
    ? insertOrder
    : insertOrder.filter(
        (id) =>
          mounted.has(id) ||
          store.truth.getNode(id)?.membership?.parentId !== targetId ||
          id === dragging,
      );
  const staying = drawnOrder.filter((id) => id !== dragging);
  const reordered =
    staying.length !== incumbents.length || staying.some((id, i) => id !== incumbents[i]);
  const landed = insertOrder.indexOf(dragging);
  let kept = synchronized && !reordered && landed === at;
  if (kept) {
    for (const id of touched) {
      if (id === dragging || landing.getNode(id)?.membership?.parentId !== targetId) continue;
      if (shownByDrop(store, landing, id) === null) continue;
      kept = false;
      break;
    }
  }
  const settled = kept
    ? seam
    : renderedSeam(store, landing, targetId, dragging, drawnOrder, mounted);
  const insertIndex =
    seam === undefined && !reordered && drawnOrder.at(-1) === dragging ? undefined : settled;
  if (insertIndex !== seam)
    trace('dnd', `hover ${targetId}: ${seam ?? 'append'} → ${insertIndex} (settled)`);
  return {
    ...drop,
    ...(insertIndex !== undefined ? { insertIndex } : {}),
    ...(reordered ? { insertOrder } : {}),
    ...(intent && insertIndex !== undefined ? { intent: { ...intent, index: insertIndex } } : {}),
  };
}

/**
 * The tree once the insert at `seam` commits, read from the accept check's
 * trial of the same drop, which that check then reuses. A drop the checks
 * refuse leaves the tree as it was and lands nowhere, so it keeps the seam it
 * asked for.
 */
function landingOutcome(world: DropWorld, dragging: NodeId, drop: DropCandidate) {
  const { targetId, asked: seam } = drop;
  try {
    const outcome = acceptTrialOf(world, dragging, drop);
    if (outcome?.ok && outcome.result) return outcome;
    trace('dnd', `hover ${targetId}: refused, keeps seam ${seam ?? 'append'}`);
    return undefined;
  } catch (error) {
    trace('dnd', `hover ${targetId}: landing trial failed: ${error}`);
    return undefined;
  }
}

/** Whether the drop itself leaves `id` shown, or null when it does not change that. */
function shownByDrop(store: Store, landing: TrialTruth, id: NodeId): boolean | null {
  const after = landing.getNode(id)?.lifecycle.state === 'visible';
  return after === (store.truth.getNode(id)?.lifecycle.state === 'visible') ? null : after;
}

/**
 * The seam `dragging` takes in `order`, counted in the children the host
 * renders: those it draws now, less any the drop hides and with any it shows,
 * and an arrival such as an unsplit survivor, which it draws in its group's
 * place.
 */
function renderedSeam(
  store: Store,
  landing: TrialTruth,
  targetId: NodeId,
  dragging: NodeId,
  order: readonly NodeId[],
  mounted = new Set(store.published.getNode(targetId)?.container?.childOrder),
): number {
  const drawn = (id: NodeId) =>
    shownByDrop(store, landing, id) ??
    (mounted.has(id) ? store.published : store.truth).getNode(id)?.lifecycle.state === 'visible';
  let seam = 0;
  for (const id of order) {
    if (id === dragging) break;
    if (drawn(id)) seam++;
  }
  return seam;
}
