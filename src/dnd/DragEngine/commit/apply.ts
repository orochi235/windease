import type { NodeId } from '../../../node.js';
import { coreOf } from '../../../store/core.js';
import { STACK_ARRIVAL, type WrapperMoveOptions } from '../../../store/options.js';
import { mutate } from '../../../store/transaction.js';
import { runTrial, withTrialInputChecks } from '../../../store/trial.js';
import { assertStackKept } from '../../../store/wrap.js';
import { dockNode, floatNode } from '../../../tear.js';
import { trace } from '../../../trace.js';
import {
  type ChildOrderCommit,
  commitControlled,
  isStoreOrderCommit,
} from '../../controlledOrder.js';
import { dropSplit, dropStack } from '../../structuralDrop.js';
import { dockingFromFor, noteDropStrategy, splitDockingFrom } from '../tree.js';
import type { DropWorld } from '../types.js';
import type { DropPlan } from './plan.js';

/** What applying a plan reads besides the plan. */
export type DropApplyWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'newStackConfig'> & {
  /** The host that owns a parent's child order, if one does. */
  readonly orderControlFor: (parentId: NodeId) => ChildOrderCommit | undefined;
};

/** What a drop must pass to commit. */
export interface DropChecks {
  /** Asked of the tree before the drop, ahead of any write. */
  readonly ready?: () => boolean;
  /**
   * Asked of the tree the drop leaves, before it commits. A drop whose order a
   * store-backed commit writes is asked about twice: as proposed, then as that
   * commit left it, which is `settled`.
   */
  readonly admits: (kind: DropPlan['kind'], settled: boolean) => boolean;
}

const REFUSED = Symbol('drop refused');

/**
 * Carry out `plan` in one transaction, and report whether it committed. A
 * refusal by `checks` writes nothing. A store error rolls the whole drop back
 * and is thrown. A parent whose order a host controls is not written: the drop
 * is tried, checked, and handed to the host as the order it would leave.
 */
export function applyDrop(
  world: DropApplyWorld,
  prepare: DropPlan | (() => DropPlan | undefined),
  checks: DropChecks,
): boolean {
  const { store } = world;
  const core = coreOf(store);
  try {
    return mutate(core, () => {
      if (checks.ready && !checks.ready()) throw REFUSED;
      const plan = typeof prepare === 'function' ? prepare() : prepare;
      if (!plan) throw REFUSED;
      const ordered = plan.kind === 'insert' || plan.kind === 'cell';
      const source = ordered
        ? store.truth.getNode(plan.draggingId)?.membership?.parentId
        : undefined;
      const controlled =
        ordered &&
        source !== undefined &&
        (plan.kind !== 'cell' || source !== plan.targetId) &&
        Boolean(world.orderControlFor(plan.targetId) || world.orderControlFor(source));
      if (controlled && plan.kind === 'insert' && plan.dock) throw REFUSED;

      const apply = () => {
        const start = core.journal.size;
        // A host that owns the order moves the pane itself, so its stack's tab is the host's too.
        write(world, controlled && plan.kind === 'insert' ? { ...plan, select: false } : plan);
        let resettles = false;
        if (ordered) {
          const settled = store.truth.getNode(plan.draggingId)?.membership?.parentId;
          if (controlled && settled === undefined) return false;
          if (
            !controlled &&
            settled !== undefined &&
            settled !== plan.targetId &&
            world.orderControlFor(settled)
          )
            return false;
          // A landing hook may rewrite another container, but not an order its host owns.
          for (const [id, prior] of core.journal.replaced(core.nodes, start)) {
            if (controlled && (id === source || id === plan.targetId || id === settled)) continue;
            const order = prior?.container?.childOrder;
            const next = core.nodes.get(id)?.container?.childOrder;
            if (!sameOrder(order, next) && world.orderControlFor(id)) return false;
          }
          resettles = controlled && storeCommits(settled);
        }
        return withTrialInputChecks(store, () => checks.admits(plan.kind, !resettles));
      };

      // A trial runs only commits that write the store, which it can take back.
      const takenBack = (id: NodeId | undefined) => {
        const commit = id === undefined ? undefined : world.orderControlFor(id);
        return commit === undefined || isStoreOrderCommit(commit);
      };
      /** Whether every host owning an order this drop changes writes it to the store. */
      const storeCommits = (settled: NodeId | undefined) =>
        ordered && takenBack(plan.targetId) && takenBack(source) && takenBack(settled);
      const orderControlFor = core.trial
        ? (id: NodeId) => {
            const commit = world.orderControlFor(id);
            return commit && isStoreOrderCommit(commit) ? commit : undefined;
          }
        : world.orderControlFor;
      if (controlled && (!core.trial || (takenBack(plan.targetId) && takenBack(source)))) {
        const tried = runTrial(store, apply);
        if (!tried.ok) throw tried.refusal;
        if (core.trial) trace('dnd', `trial: ${plan.draggingId} → ${plan.targetId} (host commit)`);
        if (
          !tried.result ||
          !commitControlled(
            store,
            orderControlFor,
            plan.draggingId,
            plan.targetId,
            tried.reader,
            plan.kind === 'insert' ? plan.index : undefined,
          )
        )
          throw REFUSED;
        // The commit can have written another order than the one proposed.
        if (
          storeCommits(tried.reader.getNode(plan.draggingId)?.membership?.parentId) &&
          !withTrialInputChecks(store, () => checks.admits(plan.kind, true))
        )
          throw REFUSED;
        return true;
      }
      if (!apply()) throw REFUSED;
      return true;
    });
  } catch (error) {
    if (error === REFUSED) return refused();
    throw error;
  }
}

function sameOrder(a: readonly NodeId[] | undefined, b: readonly NodeId[] | undefined): boolean {
  return a === b || (a?.length === b?.length && a?.every((id, i) => id === b?.[i]) === true);
}

function refused(): false {
  trace('dnd', 'drop refused at commit');
  return false;
}

/** Write the drop to the store. */
function write(world: DropApplyWorld, plan: DropPlan): void {
  const { store } = world;
  const { draggingId } = plan;
  switch (plan.kind) {
    case 'tear': {
      floatNode(store, plan.strategy, draggingId, plan.targetId, plan.input);
      const { at } = plan.input;
      trace('dnd', `drop: tear ${draggingId} → ${plan.targetId} at (${at.x}, ${at.y})`);
      return;
    }
    case 'stack': {
      const { ontoId, parentId, wrapperId } = plan;
      noteDropStrategy(world, parentId);
      if (wrapperId !== undefined) {
        const from = dockingFromFor(world, draggingId, parentId, 'newStack');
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
      noteDropStrategy(world, plan.parentId);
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
      });
      return;
    case 'cell': {
      const { targetId, cell } = plan;
      if (store.truth.getNode(draggingId)?.membership?.parentId === targetId) {
        store.patchPlacement(draggingId, { cell });
      } else {
        store.moveNode(draggingId, targetId, undefined, { arrivalPlacement: { cell } });
      }
      trace('dnd', `drop: ${draggingId} → ${targetId} cell ${cell.col},${cell.row}`);
      return;
    }
    case 'insert': {
      const { targetId, index, dock } = plan;
      if (dock) {
        noteDropStrategy(world, targetId);
        dockNode(store, draggingId, targetId, {
          ...(index !== undefined ? { at: index } : {}),
          from: dock,
        });
        return;
      }
      const options: WrapperMoveOptions = {
        ...(plan.clearCell ? { clearCell: true } : {}),
        ...(plan.select ? { [STACK_ARRIVAL]: true } : {}),
      };
      store.moveNode(draggingId, targetId, index, options);
      trace('dnd', `drop: ${draggingId} → ${targetId}@${index ?? 'append'}`);
      return;
    }
  }
}
