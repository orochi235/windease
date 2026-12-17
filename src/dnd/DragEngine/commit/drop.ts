import type { NodeId } from '../../../node.js';
import type { Store } from '../../../store/index.js';
import { trace } from '../../../trace.js';
import { checkAccept } from '../accept/check.js';
import type { DropCandidate, DropWorld } from '../types.js';
import { applyDrop } from './apply.js';
import { type GroupMakers, planDrop } from './plan.js';

export type { GroupMakers } from './plan.js';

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
  try {
    if (!live()) return;
    const plan = planDrop(world, makers, draggingId, hover);
    if (!plan) return;
    const orderControlFor = (id: NodeId) => world.orderControls.get(id);
    applyDrop({ ...world, orderControlFor }, plan, (planned) => {
      if (!live()) return false;
      const wrapperId =
        planned.kind === 'stack' || planned.kind === 'split' ? planned.wrapperId : undefined;
      const current =
        wrapperId === undefined ? world : { ...world, readWrapperId: () => wrapperId };
      const input = planned.kind === 'tear' ? planned.input : undefined;
      return checkAccept(current, draggingId, hover, input) && live();
    });
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
}
