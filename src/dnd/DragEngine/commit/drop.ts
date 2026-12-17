import type { NodeId } from '../../../node.js';
import type { Store } from '../../../store/index.js';
import { STACK_ARRIVAL, type WrapperMoveOptions } from '../../../store/options.js';
import { assertStackKept } from '../../../store/wrap.js';
import { dockNode } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { commitControlled } from '../../controlledOrder.js';
import { dropSplit, dropStack } from '../../structuralDrop.js';
import { checkAccept } from '../accept/check.js';
import { dockingFromFor, orderIndexFor, splitDockingFrom, wraps } from '../tree.js';
import type { DropCandidate, DropWorld } from '../types.js';
import { dropTear } from './tear.js';

/** How a drop that creates a stack or split names and configures it. */
export interface GroupMakers {
  makeStackId: () => NodeId;
  makeSplitId: () => NodeId;
  splitConfig: Record<string, unknown> | undefined;
}

/** Ids `${prefix}-N` counting up, skipping any id the store already holds. */
export function createIdMaker(store: Store, prefix: string): () => NodeId {
  let seq = 0;
  return () => {
    let candidate: NodeId;
    do {
      seq += 1;
      candidate = `${prefix}-${seq}` as NodeId;
    } while (store.getNodeTruth(candidate) !== undefined);
    return candidate;
  };
}

/** Carry out the drop the gesture armed. A store refusal is traced, not
 *  thrown: the drag ends either way. */
export function commitDrop(
  world: DropWorld,
  makers: GroupMakers,
  draggingId: NodeId,
  hover: DropCandidate,
  live: () => boolean,
): void {
  const { store } = world;
  let wrapperId: NodeId | undefined;
  const admit = () => {
    if (!live()) return false;
    const id = wrapperId;
    const current = id === undefined ? world : { ...world, readWrapperId: () => id };
    return checkAccept(current, draggingId, hover) && live();
  };
  if (hover.tear) {
    if (hover.cursor) dropTear(world, draggingId, hover.targetId, hover.cursor, live);
    return;
  }
  if (hover.intent?.kind === 'stack') {
    const ontoId = hover.intent.ontoId as NodeId;
    const parent = store.getNodeTruth(ontoId)?.membership?.parentId;
    if (parent === undefined) return;
    const newStack = wraps(world, hover.intent);
    if (!newStack) {
      if (!admit()) {
        trace('dnd', 'drop refused at commit');
        return;
      }
      try {
        assertStackKept(store, draggingId, ontoId, parent);
        const from = dockingFromFor(world, draggingId, parent);
        const arrival: WrapperMoveOptions = { [STACK_ARRIVAL]: true };
        store.transact(
          () => {
            if (from) dockNode(store, draggingId, parent, { from }, arrival);
            else store.stackNodes(draggingId, ontoId, { id: parent });
          },
          from ? 'dockStack' : 'stackDrop',
        );
      } catch (err) {
        trace('dnd', `drop failed: ${(err as Error).message}`);
      }
      return;
    }
    wrapperId = world.readWrapperId?.('stack') ?? makers.makeStackId();
    if (!admit()) return;
    const destination = store.getNodeTruth(ontoId)?.membership?.parentId;
    if (destination === undefined) return;
    const from = dockingFromFor(world, draggingId, destination, wraps(world, hover.intent));
    dropStack(store, draggingId, ontoId, wrapperId, world.newStackConfig, from);
    return;
  }
  if (hover.intent?.kind === 'split') {
    const { ontoId, edge, axis } = hover.intent;
    const parent = store.getNodeTruth(ontoId as NodeId)?.membership?.parentId;
    if (parent === undefined) return;
    wrapperId = world.readWrapperId?.('split') ?? makers.makeSplitId();
    dropSplit(store, {
      draggingId,
      targetId: parent,
      ontoId: ontoId as NodeId,
      axis,
      edge,
      id: wrapperId,
      wrapId: () => makers.makeStackId(),
      splitConfig: makers.splitConfig,
      dockingFrom: () => splitDockingFrom(world, draggingId, parent),
      admit,
    });
    return;
  }
  const lookupControl = (id: NodeId) => world.orderControls.get(id);
  if (hover.intent?.kind === 'cell') {
    const { cell } = hover.intent;
    const targetId = hover.targetId;
    try {
      if (!admit()) return;
      if (store.getNodeTruth(draggingId)?.membership?.parentId === targetId) {
        store.patchPlacement(draggingId, { cell });
      } else {
        if (commitControlled(store, lookupControl, draggingId, targetId, undefined, cell)) return;
        store.moveNode(draggingId, targetId, undefined, { arrivalPlacement: { cell } });
      }
      trace('dnd', `drop: ${draggingId} → ${targetId} cell ${cell.col},${cell.row}`);
    } catch (err) {
      trace('dnd', `drop failed: ${(err as Error).message}`);
    }
    return;
  }
  const target = hover.targetId;
  const initialSource = store.getNodeTruth(draggingId)?.membership?.parentId;
  const initialDock = dockingFromFor(world, draggingId, target);
  const controlled = (source: NodeId | undefined) =>
    Boolean(lookupControl(target) || (source !== undefined && lookupControl(source)));
  try {
    if (controlled(initialSource)) {
      if (initialDock) return;
      store.transact(() => {
        if (!admit() || dockingFromFor(world, draggingId, target)) return;
        commitControlled(
          store,
          lookupControl,
          draggingId,
          target,
          orderIndexFor(world, draggingId, target, hover.asked),
        );
      }, 'controlledDrop');
      return;
    }
    if (!admit()) return;
    const index = orderIndexFor(world, draggingId, target, hover.asked);
    if (initialDock) {
      dockNode(store, draggingId, target, {
        ...(index !== undefined ? { at: index } : {}),
        from: initialDock,
      });
      return;
    }
    store.moveNode(draggingId, target, index, { clearCell: true });
    trace('dnd', `drop: ${draggingId} → ${target}@${index ?? 'append'}`);
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
}
