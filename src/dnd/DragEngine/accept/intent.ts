import { projectDeparture } from '../../../drop-departure.js';
import type { NodeId } from '../../../node.js';
import { stackKeepsDestination, wrapKeepsTarget } from '../../../store/wrap.js';
import { assertFloatWrapPlacement } from '../../../tear.js';
import type { DropIntent } from '../../dropIntent.js';
import { traceReject } from '../../reject-trace.js';
import { isWithin, wraps } from '../tree.js';
import type { DropWorld } from '../types.js';

/**
 * Whether a non-`insert` intent can commit. The ordinary target checks can't
 * answer these: until now the hovered target *was* the destination, and both
 * a stack and a split reparent the onto-child instead.
 */
export function checkIntent(
  world: DropWorld,
  targetId: NodeId,
  draggingId: NodeId,
  intent: DropIntent,
): boolean {
  const { store, orderControls } = world;
  if (intent.kind === 'reject') return false;
  if (intent.kind === 'insert') return true;
  if (intent.kind === 'cell') {
    // The host commits a controlled parent's order later, and that move
    // would release the cell written here.
    if (
      !orderControls.has(targetId) ||
      store.getNodeTruth(draggingId)?.membership?.parentId === targetId
    )
      return true;
    traceReject(world.rejectTraces, targetId, `cell drop into a controlled parent`);
    return false;
  }
  const ontoId = intent.ontoId as NodeId;
  if (ontoId === draggingId) {
    traceReject(world.rejectTraces, targetId, `${intent.kind} onto the dragged node`);
    return false;
  }
  const target = store.getNodeTruth(ontoId);
  const onto = target?.membership;
  if (!onto || target.lifecycle.state === 'hidden' || target.lifecycle.state === 'destroyed')
    return false;
  const wrap = wraps(world, intent);
  if (wrap && !wrapKeepsTarget(store, draggingId, ontoId)) return false;
  if (!wrap && !stackKeepsDestination(store, draggingId, onto.parentId)) return false;
  if (wrap && store.isLocked(ontoId, 'move')) {
    traceReject(world.rejectTraces, targetId, `${intent.kind} onto ${ontoId} with lock.move`);
    return false;
  }
  if (
    store.isLocked(onto.parentId, 'arrange') ||
    (wrap && store.isLocked(onto.parentId, 'dragOut'))
  ) {
    return false;
  }
  if (intent.kind === 'split') {
    const sourcePlacement = store.getNodeTruth(draggingId)?.membership?.placement ?? {};
    if (
      ('size' in sourcePlacement || 'share' in sourcePlacement) &&
      store.isLocked(draggingId, 'resize')
    )
      return false;
    if (('size' in onto.placement || 'share' in onto.placement) && store.isLocked(ontoId, 'resize'))
      return false;
  }
  if (wrap) {
    try {
      assertFloatWrapPlacement(store, draggingId, intent.kind === 'split');
      assertFloatWrapPlacement(store, ontoId, intent.kind === 'split');
    } catch (error) {
      traceReject(world.rejectTraces, targetId, String(error));
      return false;
    }
  }
  if (isWithin(world, ontoId, draggingId)) {
    traceReject(world.rejectTraces, targetId, `${intent.kind} onto own descendant ${ontoId}`);
    return false;
  }
  // A wrap creates a node the host never asked for, so it cannot be handed to
  // a parent that owns its own child order.
  const liftedGroup =
    wrap && orderControls.size > 0
      ? projectDeparture(store, draggingId).replacement?.group
      : undefined;
  const finalParent = liftedGroup?.id === targetId ? liftedGroup.membership?.parentId : undefined;
  if (
    orderControls.has(targetId) ||
    (finalParent !== undefined && orderControls.has(finalParent))
  ) {
    traceReject(world.rejectTraces, targetId, `${intent.kind} into a controlled parent`);
    return false;
  }
  return true;
}
