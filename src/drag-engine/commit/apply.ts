import { createNode } from '../../constructors.js';
import {
  type ChildOrderCommit,
  commitControlled,
  isStoreOrderCommit,
  prepareControlled,
} from '../../dnd/controlledOrder.js';
import { dropSplit, dropStack, splitWrapperHints } from '../../dnd/structuralDrop.js';
import type { NodeId } from '../../node.js';
import { coreOf } from '../../store/core.js';
import { registerVisibleWrapper } from '../../store/lifecycle.js';
import {
  RELEASE_INHERITED_PIN,
  STACK_ARRIVAL,
  type WrapperMoveOptions,
} from '../../store/options.js';
import { mutate } from '../../store/transaction.js';
import { runTrial, withTrialInputChecks } from '../../store/trial.js';
import type { TruthView } from '../../store/view.js';
import { assertStackKept } from '../../store/wrap.js';
import { dockNodeWithMoveOptions } from '../../tear/dock.js';
import { floatNodeWithDrag } from '../../tear/float.js';
import { dockedWrapperHints, dockNode } from '../../tear.js';
import { trace } from '../../trace.js';
import { dockingFromFor, noteDropStrategy, splitDockingFrom } from '../tree.js';
import type { DropWorld } from '../types.js';
import type { DropPlan } from './plan.js';

/** What applying a plan reads besides the plan. */
export type DropApplyWorld = Pick<
  DropWorld,
  'store' | 'getStrategy' | 'suppliedStrategyDraws' | 'newStackConfig'
> & {
  /** False if the registry is known to have no current store-backed owner. */
  readonly hasStoreOrderControl?: () => boolean;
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
  readonly admits: (plan: DropPlan, start: number, hostHandoff?: boolean) => boolean;
  /** Final admission, before handing a committed result to an external owner. */
  readonly finalize?: () => boolean;
}

const REFUSED = Symbol('drop refused');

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
      if (checks.ready && !checks.ready()) throw REFUSED;
      const plan = typeof prepare === 'function' ? prepare() : prepare;
      if (!plan) throw REFUSED;
      const start = core.journal.size;
      const ordered = plan.kind === 'cell' || (plan.kind === 'insert' && !plan.wrap);
      const source = store.truth.getNode(plan.draggingId)?.membership?.parentId;
      const destination =
        plan.kind === 'stack' || plan.kind === 'split' ? plan.parentId : plan.targetId;
      if (source !== undefined && source !== destination) noteDropStrategy(world, source);
      noteDropStrategy(world, destination);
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
        return keepsOwnedOrders(world, start, offered);
      };
      // A savepoint of its own, so the journal notes every order the move changes.
      const written = () => mutate(core, moveUnlessOwned);
      const admitted = (hostHandoff = false) =>
        withTrialInputChecks(store, () => checks.admits(plan, start, hostHandoff));
      let finalized = false;
      const finish = checks.finalize;
      const finalize = finish && (() => (finalized ||= finish()));
      const settled =
        ordered && controlled
          ? commitOrder(world, plan, written, admitted, finalize)
          : written() && admitted();
      if (!settled || finalize?.() === false) throw REFUSED;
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

/** A drop may change a controlled order only if that owner is offered the transfer. */
function keepsOwnedOrders(
  { store, orderControlFor }: DropApplyWorld,
  start: number,
  offered: readonly (NodeId | undefined)[],
): boolean {
  const core = coreOf(store);
  for (const [id, prior] of core.journal.replaced(core.nodes, start)) {
    if (offered.includes(id)) continue;
    const next = core.nodes.get(id)?.container?.childOrder;
    if (!sameOrder(prior?.container?.childOrder, next) && orderControlFor(id)) return false;
  }
  return true;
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
  admitted: (hostHandoff?: boolean) => boolean,
  finalize: (() => boolean) | undefined,
): boolean {
  const { store, orderControlFor, hasStoreOrderControl } = world;
  const { draggingId, targetId } = plan;
  const core = coreOf(store);
  const insertIndex = plan.kind === 'insert' ? plan.index : undefined;
  const parentIn = (tree: TruthView) => tree.getNode(draggingId)?.membership?.parentId;
  const source = parentIn(store.truth);
  const bare = () => written() && admitted(true);
  const trialResult = (trial: ReturnType<typeof runTrial<boolean>>) => {
    if (!trial.ok) throw trial.refusal;
    return trial.result;
  };
  if (hasStoreOrderControl?.() === false) {
    if (core.trial) return bare();
    const tried = runTrial(store, bare);
    if (!trialResult(tried)) return false;
    const handoff = commitControlled(
      store,
      orderControlFor,
      draggingId,
      targetId,
      tried.reader,
      insertIndex,
      finalize,
    );
    // A redirect can leave the requested owner's order untouched and have no host recipient.
    return handoff ?? (written() && admitted());
  }
  const moved = runTrial(store, written);
  if (!trialResult(moved)) return false;
  const settled = parentIn(moved.reader);
  const parties = [settled, source, targetId];
  const owners = parties.map((id) => (id === undefined ? undefined : orderControlFor(id)));
  const hostOwned = owners.some((owner) => owner && !isStoreOrderCommit(owner));
  const storeOwned = owners.some((owner) => owner && isStoreOrderCommit(owner));
  const calls = prepareControlled(
    store,
    orderControlFor,
    draggingId,
    targetId,
    moved.reader,
    insertIndex,
  );
  if (!calls) return false;

  // The intermediate landing receives an order only if its store-backed owner ran.
  const bareOwner = owners[0];
  parties[0] = bareOwner && isStoreOrderCommit(bareOwner) ? settled : undefined;
  const writeOwners = () => {
    const start = core.journal.size;
    calls(true);
    const parent = parentIn(store.truth);
    const owner =
      parent === undefined || parent === parties[0] || parent === source || parent === targetId
        ? undefined
        : orderControlFor(parent);
    parties[3] = owner && !isStoreOrderCommit(owner) ? parent : undefined;
    if (parent === undefined || !keepsOwnedOrders(world, start, parties)) throw REFUSED;
    return parent;
  };
  const waitsForHost = (parent: NodeId) => hostOwned && parent === source && parent !== settled;
  const settle = (handoff?: (tree: TruthView) => boolean | undefined) => {
    const parent = storeOwned ? writeOwners() : undefined;
    const needsMove = parent === undefined || waitsForHost(parent);
    if (!needsMove && parent === source && source !== settled) return false;
    if (needsMove && handoff) {
      const tried = runTrial(store, bare);
      if (!trialResult(tried)) return false;
      return handoff(tried.reader) ?? bare();
    }
    if (!(needsMove ? bare() : admitted())) return false;
    return handoff?.(store.truth) !== false;
  };
  if (core.trial || !hostOwned) return settle();

  if (storeOwned && !trialResult(runTrial(store, () => settle()))) return false;
  return settle((tree) => calls(false, tree, finalize));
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
      floatNodeWithDrag(store, plan.strategy, draggingId, plan.targetId, plan.input);
      const { at } = plan.input;
      trace('dnd', `drop: tear ${draggingId} → ${plan.targetId} at (${at.x}, ${at.y})`);
      return;
    }
    case 'stack': {
      const { ontoId, parentId, wrapperId } = plan;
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
      const { targetId, index, dock, wrap } = plan;
      const options: WrapperMoveOptions = {
        ...(plan.clearCell ? { clearCell: true } : {}),
        ...(plan.select === undefined ? {} : { [STACK_ARRIVAL]: plan.select }),
      };
      if (wrap) {
        const { kind = 'group', ...container } = wrap.config;
        const wrapper = createNode({
          id: wrap.id,
          kind,
          parentId: targetId,
          hints: splitWrapperHints(dockedWrapperHints(store, draggingId, dock)),
          container: { ...container, config: container.config ?? {} },
        });
        const activate = registerVisibleWrapper(coreOf(store), wrapper);
        if (index !== undefined) store.reorderInParent(wrapper.id, index);
        const intoWrapper = { ...options, [RELEASE_INHERITED_PIN]: true } as const;
        if (dock)
          dockNodeWithMoveOptions(store, draggingId, wrapper.id, { from: dock }, intoWrapper);
        else store.moveNode(draggingId, wrapper.id, undefined, intoWrapper);
        if (store.truth.getParent(draggingId)?.lifecycle !== wrapper.lifecycle) throw REFUSED;
        activate();
        trace('dnd', `drop: ${draggingId} → ${targetId} in ${wrapper.id}`);
        return;
      }
      if (dock) {
        dockNodeWithMoveOptions(
          store,
          draggingId,
          targetId,
          { ...(index !== undefined ? { at: index } : {}), from: dock },
          options,
        );
        return;
      }
      store.moveNode(draggingId, targetId, index, options);
      trace('dnd', `drop: ${draggingId} → ${targetId}@${index ?? 'append'}`);
      return;
    }
  }
}
