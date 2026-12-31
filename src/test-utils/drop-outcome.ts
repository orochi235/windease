import { acceptChecks } from '../dnd/DragEngine/accept/check.js';
import { plannedDrop } from '../dnd/DragEngine/accept/planned.js';
import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import type { DropPlan } from '../dnd/DragEngine/commit/plan.js';
import { createDropWorld, createPreviewWrapperMakers, hoverFor } from '../dnd/hand-preview.js';
import type { AnyLayoutStrategy, HostPreview } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { runTrial } from '../store/trial.js';

type Registry = ReadonlyMap<string, AnyLayoutStrategy>;

/**
 * The plan a drag controller makes for the drop `preview` describes over
 * `targetId`. Explicit wrapper IDs override the first available split or stack ID.
 */
export function planOf(
  store: Store,
  targetId: NodeId,
  preview: HostPreview,
  registry?: Registry,
  sourceWrapperId?: NodeId,
): DropPlan {
  return planPreview(store, targetId, preview, registry, sourceWrapperId).plan;
}

function planPreview(
  store: Store,
  targetId: NodeId,
  preview: HostPreview,
  registry?: Registry,
  sourceWrapperId?: NodeId,
) {
  const world = createDropWorld(store, registry, preview.split?.config);
  const wrapperId = preview.split?.wrapperId as NodeId | undefined;
  const makers = createPreviewWrapperMakers(store, wrapperId);
  if (sourceWrapperId !== undefined) makers.makeStackId = () => sourceWrapperId;
  const hover = hoverFor(targetId, preview);
  const planned = plannedDrop(world, preview.insertId as NodeId, hover, { makers });
  if (!planned) throw new Error(`the drop of ${preview.insertId} is refused`);
  return { world, hover, ...planned };
}

/** Commits the drop `preview` describes, as a release over `targetId` would. */
export function commitDrop(
  store: Store,
  targetId: NodeId,
  preview: HostPreview,
  registry?: Registry,
  sourceWrapperId?: NodeId,
): void {
  const { world, hover, plan, site } = planPreview(
    store,
    targetId,
    preview,
    registry,
    sourceWrapperId,
  );
  const applied = applyDrop(world, plan, acceptChecks(world, plan.draggingId, hover, site));
  if (!applied) throw new Error(`the drop of ${plan.draggingId} is refused`);
}

/**
 * `preview` carrying the outcome of a trial of the drop it describes, as a
 * drag controller hands it to the hosts on the destination side. Throws when
 * the store refuses the drop.
 */
export function withDropOutcome(
  store: Store,
  targetId: NodeId,
  preview: HostPreview,
  registry?: Registry,
  sourceWrapperId?: NodeId,
): HostPreview {
  const { world, hover, plan, site } = planPreview(
    store,
    targetId,
    preview,
    registry,
    sourceWrapperId,
  );
  const trial = runTrial(store, () =>
    applyDrop(world, plan, acceptChecks(world, plan.draggingId, hover, site)),
  );
  if (!trial.ok) throw trial.refusal;
  if (!trial.result) throw new Error(`the drop of ${plan.draggingId} is refused`);
  const { reader, touched, version } = trial;
  const landedIn = plan.kind === 'split' ? plan.parentId : targetId;
  return {
    ...preview,
    outcome: { reader, touched, version, targetId: landedIn, hoveredId: targetId },
  };
}
