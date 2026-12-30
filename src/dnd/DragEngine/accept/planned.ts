import type { NodeId } from '../../../node.js';
import { trace } from '../../../trace.js';
import { type DropPlan, planDrop } from '../commit/plan.js';
import type { DropCandidate, DropWorld } from '../types.js';
import { tearStrategyFor } from '../tree.js';
import { type DropSite, sameSite, siteFor } from './site.js';

/** A plan and the site it was made for, which the drop's checks judge. */
export interface PlannedDrop {
  readonly plan: DropPlan;
  readonly site: DropSite;
}

/**
 * Plan `drop` where it lands now, for the hover's trial and the commit alike.
 * Naming a wrapper or reading tear geometry can call the host, which may
 * change the tree, so the site is read again after either. A drop whose site moved is discarded rather
 * than planned again: what the pointer was offered was the old one.
 */
export function plannedDrop(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  options?: Parameters<typeof planDrop>[3],
): PlannedDrop | undefined {
  const site = siteFor(world, draggingId, drop);
  const plan = site && planDrop(world, draggingId, drop, options);
  if (!plan) return undefined;
  const namesWrapper =
    (plan.kind === 'stack' || plan.kind === 'split') && plan.wrapperId !== undefined;
  if (!namesWrapper && plan.kind !== 'tear') return { plan, site };
  const current = siteFor(world, draggingId, drop);
  if (
    !current ||
    !sameSite(site, current) ||
    (plan.kind === 'tear' &&
      tearStrategyFor(world, draggingId, current.targetId) !== plan.strategy)
  ) {
    trace('dnd', `${plan.kind} of ${draggingId}: ${site.targetId} changed while planning the drop`);
    return undefined;
  }
  return { plan, site: current };
}
