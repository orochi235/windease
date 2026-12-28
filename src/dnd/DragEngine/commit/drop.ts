import { changeStands } from '../../../errors.js';
import type { NodeId } from '../../../node.js';
import { trace } from '../../../trace.js';
import { acceptChecks } from '../accept/check.js';
import type { DropCandidate, DropWorld } from '../types.js';
import { applyDrop } from './apply.js';
import { type GroupMakers, planDrop } from './plan.js';

export { createIdMaker, type GroupMakers } from './plan.js';

/** Carry out the armed drop and report whether it committed. */
export function commitDrop(
  world: DropWorld,
  makers: GroupMakers,
  draggingId: NodeId,
  hover: DropCandidate,
  live: () => boolean,
  stillUnderPointer: () => boolean,
  admitted: () => void,
): boolean {
  try {
    if (!live()) return false;
    if (hover.tear && !hover.cursor) return false;
    const prepare = () => {
      const plan = planDrop(world, draggingId, hover, { makers });
      return plan && checks.ready() && live() ? plan : undefined;
    };
    const checks = acceptChecks(world, draggingId, hover);
    const orderControlFor = (id: NodeId) => world.orderControls.get(id);
    return applyDrop({ ...world, orderControlFor }, prepare, {
      ready: () => live() && stillUnderPointer(),
      admits: (kind) => {
        if (!checks.admits(kind) || !live()) return false;
        admitted();
        return true;
      },
    });
  } catch (err) {
    // Listeners looped over a drop that had already committed, and the gesture reports it as one.
    if (changeStands(err)) throw err;
    trace('dnd', `drop failed: ${(err as Error).message}`);
    return false;
  }
}
