import { changeStands } from '../../../errors.js';
import type { NodeId } from '../../../node.js';
import { coreOf } from '../../../store/core.js';
import { trace } from '../../../trace.js';
import { admitsOutcome, measuredBefore } from '../accept/check.js';
import { plannedDrop } from '../accept/planned.js';
import { sameSite, siteFor } from '../accept/site.js';
import { sameCandidate } from '../hover.js';
import { sameDropStrategy, tearStrategyFor } from '../tree.js';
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
  sameRelease: () => boolean = () => true,
): boolean {
  try {
    if (!live()) return false;
    let checks: DropChecks | undefined;
    const prepare = () => {
      const core = coreOf(world.store);
      const version = core.version;
      const start = core.journal.size;
      const hover = releaseCandidate();
      if (!hover || (hover.tear && !hover.cursor)) return undefined;
      const planned = plannedDrop(world, draggingId, hover, { makers });
      if (!planned) return undefined;
      let { site } = planned;
      const { plan } = planned;
      const measured = { ...world, naturalSizeOf: measuredBefore(world, draggingId, site) };
      if (!live()) return undefined;
      if (version !== core.version || start !== core.journal.size) {
        const settledVersion = core.version;
        const settledStart = core.journal.size;
        const current = releaseCandidate();
        if (!current || !sameCandidate(hover, current)) return undefined;
        const checked = siteFor(world, draggingId, current);
        if (!checked || !sameSite(site, checked, true)) return undefined;
        if (
          plan.kind === 'tear' &&
          (current.cursor?.x !== hover.cursor?.x ||
            current.cursor?.y !== hover.cursor?.y ||
            !sameDropStrategy(tearStrategyFor(world, draggingId, checked.targetId), plan.strategy))
        )
          return undefined;
        if (settledVersion !== core.version || settledStart !== core.journal.size || !sameRelease())
          return undefined;
        site = checked;
      }
      checks = {
        admits: (plan, start) => admitsOutcome(measured, draggingId, hover, site, plan, start),
      };
      return plan;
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
