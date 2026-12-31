import { WRAPPED_INSERT_EDGE } from '../../dnd/dropIntent.js';
import type { NodeId } from '../../node.js';
import { coreOf } from '../../store/core.js';
import { trace } from '../../trace.js';
import { type DropPlan, planDrop } from '../commit/plan.js';
import { sameDropStrategy, tearStrategyFor } from '../tree.js';
import type { DropCandidate, DropWorld } from '../types.js';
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
  const structural =
    site?.structural ||
    drop.tear ||
    (drop.intent?.kind === 'insert' && drop.intent[WRAPPED_INSERT_EDGE]);
  const core = structural ? coreOf(world.store) : undefined;
  const version = core?.version;
  const journalSize = core?.journal.size;
  const plan = site && planDrop(world, draggingId, drop, options);
  if (!plan) return undefined;
  const namesWrapper =
    ((plan.kind === 'stack' || plan.kind === 'split') && plan.wrapperId !== undefined) ||
    (plan.kind === 'insert' && plan.wrap !== undefined);
  if (!namesWrapper && plan.kind !== 'tear') return { plan, site };
  const treeChanged = version !== core?.version || journalSize !== core?.journal.size;
  if (plan.kind === 'tear') {
    const currentStrategy = tearStrategyFor(world, draggingId, site.targetId);
    if (!sameDropStrategy(currentStrategy, plan.strategy)) return undefined;
    if (!treeChanged) return { plan, site };
  }
  const current = siteFor(world, draggingId, drop);
  if (!current || !sameSite(site, current, treeChanged)) {
    trace('dnd', `${plan.kind} of ${draggingId}: ${site.targetId} changed while planning the drop`);
    return undefined;
  }
  return { plan, site: current };
}
