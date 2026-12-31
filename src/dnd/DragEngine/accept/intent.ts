import { departureNodes } from '../../../drop-departure.js';
import type { NodeId } from '../../../node.js';
import { STACK_STRATEGY_ID } from '../../../store/options.js';
import {
  assertSplitPaneWrites,
  docksInNewStack,
  splitPaneWrites,
  stackKeepsDestination,
  wrapKeepsTarget,
} from '../../../store/wrap.js';
import { assertFloatWrapPlacement } from '../../../tear.js';
import type { DropIntent } from '../../dropIntent.js';
import { traceReject } from '../../reject-trace.js';
import { splitDropWrap } from '../../structuralDrop.js';
import { dropBranchVisible } from '../branch.js';
import { dockingFromFor, isWithin, prospectiveStack, wraps } from '../tree.js';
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
  if (intent.kind === 'insert' || intent.kind === 'cell') return true;
  const ontoId = intent.ontoId as NodeId;
  if (ontoId === draggingId) {
    traceReject(world.rejectTraces, targetId, `${intent.kind} onto the dragged node`);
    return false;
  }
  const target = store.truth.getNode(ontoId);
  const onto = target?.membership;
  if (!onto || target.lifecycle.state === 'hidden' || target.lifecycle.state === 'destroyed')
    return false;
  const wrap = wraps(world, intent);
  if (
    wrap &&
    (!dropBranchVisible(store, ontoId, world) || !wrapKeepsTarget(store, draggingId, ontoId))
  )
    return false;
  if (!wrap && !stackKeepsDestination(store, draggingId, onto.parentId)) return false;
  if (wrap && store.truth.isLocked(ontoId, 'move')) {
    traceReject(world.rejectTraces, targetId, `${intent.kind} onto ${ontoId} with lock.move`);
    return false;
  }
  if (
    store.truth.isLocked(onto.parentId, 'arrange') ||
    (wrap && store.truth.isLocked(onto.parentId, 'dragOut'))
  ) {
    return false;
  }
  if (wrap) {
    try {
      if (intent.kind === 'split') {
        const wrapsSource =
          splitDropWrap(
            store.truth.getNode(onto.parentId)?.container?.config,
            store.truth.getNode(draggingId)?.container?.strategyId,
          ) !== undefined;
        assertSplitPaneWrites(store, splitPaneWrites(draggingId, ontoId, wrapsSource));
      } else {
        assertFloatWrapPlacement(store, ontoId, false);
        try {
          assertFloatWrapPlacement(store, draggingId, false);
        } catch (error) {
          const parent = store.truth.getNode(onto.parentId);
          const stack =
            parent && prospectiveStack(world, parent, STACK_STRATEGY_ID, world.newStackConfig);
          if (
            docksInNewStack(store, draggingId, stack) ||
            dockingFromFor(world, draggingId, onto.parentId, 'newStack')
          )
            throw error;
        }
      }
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
      ? departureNodes(store.truth, draggingId).replacement?.group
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
