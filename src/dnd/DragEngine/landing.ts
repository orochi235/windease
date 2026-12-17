import type { NodeId } from '../../node.js';
import { runTrial } from '../../store/trial.js';
import { trace } from '../../trace.js';
import { orderIndexOfSeam } from '../seamIndex.js';
import { applyWorldOf } from './accept/check.js';
import { applyDrop } from './commit/apply.js';
import { planDrop } from './commit/plan.js';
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
  const container = store.getNodeTruth(targetId)?.container;
  const order = container?.childOrder;
  const ordinary = seam === undefined ? {} : { insertIndex: seam };
  if (dragging === undefined || !order) return ordinary;
  const local = store.getNodeTruth(dragging)?.membership?.parentId === targetId;
  const pinned = (id: NodeId) => container?.allowsPinning && store.getPinnedIndex(id) !== null;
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

/** `targetId`'s `childOrder` once the insert at `seam` commits, from a trial of it. */
function landedOrder(
  world: DropWorld,
  dragging: NodeId,
  targetId: NodeId,
  seam: number | undefined,
): readonly NodeId[] | undefined {
  const plan = planDrop(world, dragging, {
    targetId,
    ...(seam !== undefined ? { asked: seam } : {}),
  });
  if (plan?.kind !== 'insert') return undefined;
  // The order is the same whatever the policies answer, so this trial asks none.
  const run = () =>
    runTrial(world.store, () => applyDrop(applyWorldOf(world), plan, { admits: () => true }));
  try {
    const { outcome } = world.trials?.reuseOrRun(plan, 'landing', run) ?? { outcome: run() };
    if (!outcome.ok || !outcome.result) return undefined;
    return outcome.reader.getNode(targetId)?.container?.childOrder;
  } catch (error) {
    trace('dnd', `hover ${targetId}: landing trial failed: ${error}`);
    return undefined;
  }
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
  const mounted = new Set(store.getNode(targetId)?.container?.childOrder);
  const drawn = (id: NodeId) =>
    mounted.has(id)
      ? store.getNode(id)?.lifecycle.state === 'visible'
      : store.getNodeTruth(id)?.lifecycle.state === 'visible';
  let seam = 0;
  for (const id of order) {
    if (id === dragging) break;
    if (drawn(id)) seam++;
  }
  return seam;
}
