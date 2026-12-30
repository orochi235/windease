import { changeStands } from '../../../errors.js';
import type { NodeId } from '../../../node.js';
import { trace } from '../../../trace.js';
import { acceptChecks } from '../accept/check.js';
import { plannedDrop } from '../accept/planned.js';
import type { DropCandidate, DropWorld } from '../types.js';
import { applyDrop, type DropChecks } from './apply.js';
import type { GroupMakers } from './plan.js';

export { createIdMaker, type GroupMakers } from './plan.js';

/** Carry out the armed drop and report whether it committed. */
export function commitDrop(
  world: DropWorld,
  makers: GroupMakers,
  draggingId: NodeId,
  releaseCandidate: () => DropCandidate | undefined,
  live: () => boolean,
  admitted: () => boolean,
): boolean {
  try {
    if (!live()) return false;
    let checks: DropChecks | undefined;
    const prepare = () => {
      const hover = releaseCandidate();
      if (!hover || (hover.tear && !hover.cursor)) return undefined;
      const planned = plannedDrop(world, draggingId, hover, { makers });
      if (!planned || !live()) return undefined;
      checks = acceptChecks(world, draggingId, hover, planned.site);
      return planned.plan;
    };
    const orderControlFor = (id: NodeId) => world.orderControls.get(id);
    return applyDrop({ ...world, orderControlFor }, prepare, {
      ready: live,
      admits: (plan, start, hostHandoff) =>
        checks?.admits(plan, start, hostHandoff) === true && live(),
      finalize: () => live() && admitted(),
    });
  } catch (err) {
    // Listeners looped over a drop that had already committed, and the gesture reports it as one.
    if (changeStands(err)) throw err;
    trace('dnd', `drop failed: ${(err as Error).message}`);
    return false;
  }
}
