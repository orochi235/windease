import type { NodeId } from '../../../node.js';
import type { PreviewOutcome } from '../../../preview-outcome.js';
import { recordTrialInputOnce, runTrial, type TrialOutcome } from '../../../store/trial.js';
import type { DragFloatInput } from '../../../tear/types.js';
import { trace } from '../../../trace.js';
import { traceReject } from '../../reject-trace.js';
import { applyDrop } from '../commit/apply.js';
import { effectiveTarget } from '../targets.js';
import { dropStrategyAt, sameDropStrategy } from '../tree.js';
import type { DragEngineOptions, DragState, DropCandidate, DropWorld } from '../types.js';
import { admitsOutcome, applyWorldOf, measuredBefore } from './check.js';
import { plannedDrop } from './planned.js';
import type { DropSite } from './site.js';
import type { AcceptVerdicts } from './verdicts.js';

/**
 * Whether `draggingId` may drop on `drop.targetId`: the source and target
 * checks on the tree as it is, then a trial of the drop, asking the target's
 * `config.accepts`, `acceptPolicy` and `strategy.canAccept` about the tree the
 * drop leaves. Runs on every hover sample.
 */
export function checkAccept(
  world: DropWorld,
  draggingId: NodeId | undefined,
  drop: DropCandidate,
  preparedTear?: DragFloatInput,
  preview?: (
    reader: PreviewOutcome['reader'],
    touched: PreviewOutcome['touched'],
    version: number,
    site: DropSite,
  ) => void,
): boolean {
  if (draggingId === undefined) return false;
  const tried = trialFor(world, draggingId, drop, preparedTear);
  if (!tried) return false;
  const { site, outcome } = tried;
  if (!outcome.ok) {
    traceReject(world.rejectTraces, site.targetId, String(outcome.refusal));
    return false;
  }
  if (outcome.result && !drop.tear)
    preview?.(outcome.reader, outcome.touched, outcome.version, site);
  return outcome.result;
}

/**
 * @internal The tree an accepted drop of `draggingId` leaves, from the trial
 * `checkAccept` cached, for the hosts on the destination side to lay out.
 * Undefined for a tear, whose float point moves every sample, and for a drop
 * the checks refuse.
 */
export function dropOutcomeFor(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
): PreviewOutcome | undefined {
  if (drop.tear) return undefined;
  const tried = trialFor(world, draggingId, drop);
  if (!tried?.outcome.ok || !tried.outcome.result) return undefined;
  const { outcome, site } = tried;
  return {
    reader: outcome.reader,
    touched: outcome.touched,
    version: outcome.version,
    targetId: site.targetId,
    hoveredId: site.hoveredId,
  };
}

/**
 * @internal {@link dropOutcomeFor} the hover `active` shows, when it is
 * accepted and is still the last sample's `candidate`. A host's fault is
 * traced and previews nothing.
 */
export function hoverOutcome(
  world: DropWorld,
  active: DragState,
  candidate: DropCandidate | undefined,
  verdicts: AcceptVerdicts,
): PreviewOutcome | undefined {
  const { hover, draggingId } = active;
  if (!hover?.accepted || !candidate || candidate.targetId !== hover.targetId) return undefined;
  try {
    return verdicts.settle(() => dropOutcomeFor(world, draggingId, candidate));
  } catch (error) {
    trace('dnd', `preview outcome for ${hover.targetId} failed: ${error}`);
    return undefined;
  }
}

/**
 * @internal The trial `checkAccept` runs for `drop`, run now or reused while
 * its plan holds, so a caller reading the tree it leaves shares one trial
 * with the accept check that follows.
 */
export function acceptTrialOf(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
): TrialOutcome<boolean> | undefined {
  return trialFor(world, draggingId, drop)?.outcome;
}

/** Where `drop` lands and its trial, reused from `world.trials` while its plan holds. */
function trialFor(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  preparedTear?: DragFloatInput,
): { site: DropSite; outcome: TrialOutcome<boolean> } | undefined {
  const planned = plannedDrop(
    world,
    draggingId,
    drop,
    preparedTear ? { tear: preparedTear } : undefined,
  );
  if (!planned) return undefined;
  const { plan, site } = planned;
  // A host's policy or strategy that throws is a fault to report, not a refusal.
  let hostError: { readonly error: unknown } | undefined;
  let before = world.naturalSizeOf;
  const naturalSizeOf = (parent: NodeId, id: NodeId) => before?.(parent, id);
  const run = (readNatural: DragEngineOptions['naturalSizeOf']) => {
    recordTrialInputOnce(world.store, 'drop-original-strategy', () => () => {
      const target = world.store.truth.getNode(site.targetId);
      return sameDropStrategy(target && dropStrategyAt(world, target), site.originalStrategy);
    });
    before = measuredBefore(world, draggingId, site);
    const measured = { ...world, naturalSizeOf: readNatural };
    return runTrial(world.store, () =>
      applyDrop(applyWorldOf(measured), plan, {
        admits: (_plan, start) => {
          try {
            return admitsOutcome(measured, draggingId, drop, site, plan, start);
          } catch (error) {
            hostError = { error };
            throw error;
          }
        },
      }),
    );
  };
  const outcome =
    world.trials?.reuseOrRun(
      plan,
      [
        drop.targetId,
        drop.asked,
        effectiveTarget(world.dropTargets.get(site.hoveredId)),
        effectiveTarget(world.dropTargets.get(site.targetId)),
        site.sourceKind,
        site.sourceLifecycle,
      ],
      run,
      { naturalSizeOf, keep: () => hostError === undefined },
    ).outcome ?? run(naturalSizeOf);
  if (hostError) throw hostError.error;
  return { site, outcome };
}
