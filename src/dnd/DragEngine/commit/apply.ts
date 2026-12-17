import type { NodeId } from '../../../node.js';
import { coreOf } from '../../../store/core.js';
import { STACK_ARRIVAL, type WrapperMoveOptions } from '../../../store/options.js';
import { mutate } from '../../../store/transaction.js';
import { assertStackKept } from '../../../store/wrap.js';
import { dockNode, floatNode } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { type ChildOrderCommit, commitControlled } from '../../controlledOrder.js';
import { dropSplit, dropStack } from '../../structuralDrop.js';
import { dockingFromFor, splitDockingFrom } from '../tree.js';
import type { DropWorld } from '../types.js';
import type { DropPlan } from './plan.js';

/** What applying a plan reads besides the plan. */
export type DropApplyWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'newStackConfig'> & {
  /** The host that owns a parent's child order, if one does. */
  readonly orderControlFor: (parentId: NodeId) => ChildOrderCommit | undefined;
};

/**
 * Carry out `plan` in one transaction. `admit` is asked inside it before
 * anything is written; a refusal writes nothing. A store error rolls the whole
 * drop back and is thrown.
 */
export function applyDrop(
  world: DropApplyWorld,
  plan: DropPlan,
  admit: (plan: DropPlan) => boolean,
): void {
  const { store } = world;
  const admitted = () => {
    if (admit(plan)) return true;
    trace('dnd', 'drop refused at commit');
    return false;
  };
  mutate(coreOf(store), () => {
    const { draggingId } = plan;
    switch (plan.kind) {
      case 'tear': {
        if (!admitted()) return;
        floatNode(store, plan.strategy, draggingId, plan.targetId, plan.input);
        const { at } = plan.input;
        trace('dnd', `drop: tear ${draggingId} → ${plan.targetId} at (${at.x}, ${at.y})`);
        return;
      }
      case 'stack': {
        const { ontoId, parentId, wrapperId } = plan;
        if (!admitted()) return;
        if (wrapperId !== undefined) {
          const from = dockingFromFor(world, draggingId, parentId, true);
          dropStack(store, draggingId, ontoId, wrapperId, plan.config, from);
          return;
        }
        assertStackKept(store, draggingId, ontoId, parentId);
        const from = dockingFromFor(world, draggingId, parentId);
        const arrival: WrapperMoveOptions = { [STACK_ARRIVAL]: true };
        store.transact(
          () => {
            if (from) dockNode(store, draggingId, parentId, { from }, arrival);
            else store.stackNodes(draggingId, ontoId, { id: parentId });
          },
          from ? 'dockStack' : 'stackDrop',
        );
        return;
      }
      case 'split':
        dropSplit(store, {
          draggingId,
          targetId: plan.parentId,
          ontoId: plan.ontoId,
          axis: plan.axis,
          edge: plan.edge,
          id: plan.wrapperId,
          ...(plan.sourceWrapperId !== undefined ? { wrapperId: plan.sourceWrapperId } : {}),
          splitConfig: plan.config,
          dockingFrom: () => splitDockingFrom(world, draggingId, plan.parentId),
          admit: () => admit(plan),
        });
        return;
      case 'cell': {
        const { targetId, cell } = plan;
        if (!admitted()) return;
        if (store.getNodeTruth(draggingId)?.membership?.parentId === targetId) {
          store.patchPlacement(draggingId, { cell });
        } else if (
          !commitControlled(store, world.orderControlFor, draggingId, targetId, undefined, cell)
        ) {
          store.moveNode(draggingId, targetId, undefined, { arrivalPlacement: { cell } });
        }
        trace('dnd', `drop: ${draggingId} → ${targetId} cell ${cell.col},${cell.row}`);
        return;
      }
      case 'insert': {
        const { targetId, index, dock } = plan;
        if (!admitted()) return;
        if (dock) {
          dockNode(store, draggingId, targetId, {
            ...(index !== undefined ? { at: index } : {}),
            from: dock,
          });
          return;
        }
        if (commitControlled(store, world.orderControlFor, draggingId, targetId, index)) return;
        store.moveNode(draggingId, targetId, index, plan.clearCell ? { clearCell: true } : {});
        trace('dnd', `drop: ${draggingId} → ${targetId}@${index ?? 'append'}`);
        return;
      }
    }
  });
}
