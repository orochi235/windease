import type { NodeId } from '../../node.js';
import type { TrialOutcome } from '../../store/trial.js';
import { trace } from '../../trace.js';
import { orderIndexOfSeam } from '../seamIndex.js';
import { acceptTrialOf } from './accept/trial.js';
import type { DropWorld } from './types.js';

/**
 * The seam a drop asked for at `seam` in `targetId` lands at, read from a
 * trial of the drop: pinned children keep their slots and a departure can
 * prune or unsplit a group here. Reported on the hover, so the insertion
 * preview shows the slot the drop takes, not one a pin refuses. Pins hold
 * `childOrder` slots, so `insertOrder` is the order the trial leaves and the
 * seam is counted back in rendered children.
 */
export function landingPreviewFor(
  world: DropWorld,
  dragging: NodeId | undefined,
  targetId: NodeId,
  seam: number | undefined,
): { insertIndex?: number; insertOrder?: readonly NodeId[] } {
  const { store } = world;
  const container = store.truth.getNode(targetId)?.container;
  const order = container?.childOrder;
  const ordinary = seam === undefined ? {} : { insertIndex: seam };
  if (dragging === undefined || !order) return ordinary;
  const local = store.truth.getNode(dragging)?.membership?.parentId === targetId;
  const pinned = (id: NodeId) =>
    container?.allowsPinning && store.truth.getPinnedIndex(id) !== null;
  if (local && !pinned(dragging) && !order.some(pinned)) return ordinary;
  const insertOrder = landedOrder(world, dragging, targetId, seam);
  if (!insertOrder) return ordinary;
  const incumbents = order.filter((id) => id !== dragging);
  const asked =
    seam === undefined ? incumbents.length : orderIndexOfSeam(store, targetId, dragging, seam);
  const at = Math.max(0, Math.min(asked, incumbents.length));
  const staying = insertOrder.filter((id) => id !== dragging);
  const reordered =
    staying.length !== incumbents.length || staying.some((id, i) => id !== incumbents[i]);
  const landed = insertOrder.indexOf(dragging);
  const insertIndex =
    !reordered && landed === at ? seam : renderedSeam(world, targetId, dragging, insertOrder);
  if (insertIndex !== seam)
    trace('dnd', `hover ${targetId}: ${seam ?? 'append'} → ${insertIndex} (settled)`);
  return {
    ...(insertIndex !== undefined ? { insertIndex } : {}),
    ...(reordered ? { insertOrder } : {}),
  };
}

/**
 * `targetId`'s `childOrder` once the insert at `seam` commits, read from the
 * accept check's trial of the same drop, which that check then reuses. A drop
 * the checks refuse leaves the tree as it was and lands nowhere, so it keeps
 * the seam it asked for.
 */
function landedOrder(
  world: DropWorld,
  dragging: NodeId,
  targetId: NodeId,
  seam: number | undefined,
): readonly NodeId[] | undefined {
  const drop = { targetId, ...(seam !== undefined ? { asked: seam } : {}) };
  try {
    const outcome = acceptTrialOf(world, dragging, drop);
    if (outcome?.ok && outcome.result) return orderIn(outcome, targetId);
    trace('dnd', `hover ${targetId}: refused, keeps seam ${seam ?? 'append'}`);
    return undefined;
  } catch (error) {
    trace('dnd', `hover ${targetId}: landing trial failed: ${error}`);
    return undefined;
  }
}

function orderIn(outcome: TrialOutcome<boolean>, targetId: NodeId): readonly NodeId[] | undefined {
  return outcome.reader.getNode(targetId)?.container?.childOrder;
}

/**
 * The seam `dragging` takes in `order`, counted in the children the host
 * renders: those it draws now, and an arrival such as an unsplit survivor,
 * which it draws in its group's place.
 */
function renderedSeam(
  world: DropWorld,
  targetId: NodeId,
  dragging: NodeId,
  order: readonly NodeId[],
): number {
  const { store } = world;
  const mounted = new Set(store.published.getNode(targetId)?.container?.childOrder);
  const drawn = (id: NodeId) =>
    mounted.has(id)
      ? store.published.getNode(id)?.lifecycle.state === 'visible'
      : store.truth.getNode(id)?.lifecycle.state === 'visible';
  let seam = 0;
  for (const id of order) {
    if (id === dragging) break;
    if (drawn(id)) seam++;
  }
  return seam;
}
