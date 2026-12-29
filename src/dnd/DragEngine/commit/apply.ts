import type { NodeId } from '../../../node.js';
import { coreOf } from '../../../store/core.js';
import { STACK_ARRIVAL, type WrapperMoveOptions } from '../../../store/options.js';
import { mutate } from '../../../store/transaction.js';
import { runTrial, withTrialInputChecks } from '../../../store/trial.js';
import type { TruthView } from '../../../store/view.js';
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
  /** Every registered owner, where the caller has them, so a drop none of whose owners write the store is tried once. */
  readonly orderControls?: DropWorld['orderControls'];
  /** The host that owns a parent's child order, if one does. */
  readonly orderControlFor: (parentId: NodeId) => ChildOrderCommit | undefined;
};

/** What a drop must pass to commit. */
export interface DropChecks {
  /** Asked of the tree before the drop, ahead of any write. */
  readonly ready?: () => boolean;
  /**
   * Asked of the tree the drop leaves, before it commits. Where a store-backed
   * commit writes the order, that is the tree the commit leaves.
   */
  readonly admits: (plan: DropPlan, start: number) => boolean;
}

const REFUSED = Symbol('drop refused');
const NOT_MOVED = Symbol('pane left for its host to move');

/**
 * Carry out `plan` in one transaction, and report whether it committed. A
 * refusal by `checks` writes nothing. A store error rolls the whole drop back
 * and is thrown. A parent whose order a host controls is not written: the drop
 * is tried, checked, and handed to the host as the order it would leave. One
 * whose commit writes only the store is checked as that commit leaves it.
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
      const start = core.journal.size;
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

      /** Move the pane, unless that changes an order whose owner is not asked. */
      const moveUnlessOwned = () => {
        const start = core.journal.size;
        // A host that owns the order moves the pane itself, so its stack's tab is the host's too.
        write(world, controlled && plan.kind === 'insert' ? { ...plan, select: false } : plan);
        /** The orders the host is handed, which it may refuse itself. */
        const offered: (NodeId | undefined)[] = [];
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
          if (controlled) offered.push(source, plan.targetId, settled);
        }
        // A landing hook may rewrite another container, but not an order its host owns.
        for (const [id, prior] of core.journal.replaced(core.nodes, start)) {
          if (offered.includes(id)) continue;
          const next = core.nodes.get(id)?.container?.childOrder;
          if (!sameOrder(prior?.container?.childOrder, next) && world.orderControlFor(id))
            return false;
        }
        return true;
      };
      // A savepoint of its own, so the journal notes every order the move changes.
      const written = () => mutate(core, moveUnlessOwned);
      const admitted = () => withTrialInputChecks(store, () => checks.admits(plan, start));
      const settled =
        ordered && controlled
          ? commitOrder(world, plan, written, admitted)
          : written() && admitted();
      if (!settled) throw REFUSED;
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

type OrderedPlan = Extract<DropPlan, { kind: 'insert' | 'cell' }>;

/**
 * Hand a controlled drop to its owners, once the tree it leaves is admitted.
 * `written` makes the bare move. In a trial, only what can be taken back runs.
 */
function commitOrder(
  world: DropApplyWorld,
  plan: OrderedPlan,
  written: () => boolean,
  admitted: () => boolean,
): boolean {
  const { store, orderControlFor, orderControls } = world;
  const { draggingId, targetId } = plan;
  const core = coreOf(store);
  const insertIndex = plan.kind === 'insert' ? plan.index : undefined;
  const parentIn = (tree: TruthView) => tree.getNode(draggingId)?.membership?.parentId;
  const source = parentIn(store.truth);
  const storeOwnerOf = (id: NodeId) => {
    const commit = orderControlFor(id);
    return commit && isStoreOrderCommit(commit) ? commit : undefined;
  };
  /** The tree the bare move leaves, which owners are handed their orders from. */
  let proposal: TruthView | undefined;
  /**
   * Leave the tree the drop would, and ask whether it is admitted. Owners that
   * write only the store run, so theirs is the order judged.
   */
  const attempt = (): boolean => {
    const bare = () => written() && admitted();
    if (orderControls && ![...orderControls.values()].some(isStoreOrderCommit)) return bare();
    const moved = runTrial(store, written);
    if (!moved.ok) throw moved.refusal;
    if (!moved.result) return false;
    proposal = moved.reader;
    const settled = parentIn(moved.reader);
    const parties = [settled, source, targetId].filter((id) => id !== undefined);
    if (!parties.some(storeOwnerOf)) return bare();
    const hostOwned = parties.some((id) => orderControlFor(id) && !storeOwnerOf(id));
    try {
      return mutate(core, () => {
        commitControlled(store, storeOwnerOf, draggingId, targetId, moved.reader, insertIndex);
        // The host was to move the pane, so only the bare move shows where it goes.
        if (hostOwned && parentIn(store.truth) !== settled) throw NOT_MOVED;
        return admitted();
      });
    } catch (error) {
      if (error !== NOT_MOVED) throw error;
      return bare();
    }
  };
  if (core.trial) {
    trace('dnd', `trial: ${draggingId} → ${targetId} (controlled)`);
    return attempt();
  }
  const tried = runTrial(store, attempt);
  if (!tried.ok) throw tried.refusal;
  return (
    tried.result &&
    commitControlled(
      store,
      orderControlFor,
      draggingId,
      targetId,
      proposal ?? tried.reader,
      insertIndex,
    )
  );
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
        dockNode(
          store,
          draggingId,
          targetId,
          {
            ...(index !== undefined ? { at: index } : {}),
            from: dock,
          },
          plan.select ? { [STACK_ARRIVAL]: true } : undefined,
        );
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
