import type { NodeId } from '../../../node.js';
import { trace } from '../../../trace.js';
import { acceptChecks } from '../accept/check.js';
import type { DropCandidate, DropWorld } from '../types.js';
import { applyDrop } from './apply.js';
import { type GroupMakers, planDrop } from './plan.js';

export { createIdMaker, type GroupMakers } from './plan.js';

/** Carry out the drop the gesture armed. A store refusal is traced, not
 *  thrown: the drag ends either way. */
export function commitDrop(
  world: DropWorld,
  makers: GroupMakers,
  draggingId: NodeId,
  hover: DropCandidate,
  live: () => boolean,
  stillUnderPointer: () => boolean,
): void {
  try {
    if (!live()) return;
    const { cursor } = hover;
    if (hover.tear) {
      if (!cursor) return;
      if (world.dropTargets.get(hover.targetId)?.getDropIntent?.(cursor)?.kind === 'reject') return;
    }
    const plan = planDrop(world, draggingId, hover, { makers });
    if (!plan) return;
    const checks = acceptChecks(world, draggingId, hover);
    const orderControlFor = (id: NodeId) => world.orderControls.get(id);
    applyDrop({ ...world, orderControlFor }, plan, {
      ready: () => live() && stillUnderPointer() && checks.ready(),
      admits: () => checks.admits() && live(),
    });
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
}
