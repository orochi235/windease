import { acceptChecks } from '../dnd/DragEngine/accept/check.js';
import { siteFor } from '../dnd/DragEngine/accept/site.js';
import { applyDrop, type DropChecks } from '../dnd/DragEngine/commit/apply.js';
import { type DropPlan, planDrop } from '../dnd/DragEngine/commit/plan.js';
import type { DropCandidate, DropWorld } from '../dnd/DragEngine/types.js';
import { createDropWorld, createPreviewWrapperMakers, hoverFor } from '../dnd/hand-preview.js';
import type { HostPreview, LayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { runTrial } from '../store/trial.js';

type Registry = ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;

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
  const world = createDropWorld(store, registry, preview.split?.config);
  const wrapperId = preview.split?.wrapperId as NodeId | undefined;
  const makers = createPreviewWrapperMakers(store, wrapperId);
  if (sourceWrapperId !== undefined) makers.makeStackId = () => sourceWrapperId;
  const plan = planDrop(world, preview.insertId as NodeId, hoverFor(targetId, preview), { makers });
  if (!plan) throw new Error(`no drop of ${preview.insertId} into ${targetId}`);
  return plan;
}

/** The checks a release over `hover` commits behind. */
function checksAt(world: DropWorld, draggingId: NodeId, hover: DropCandidate): DropChecks {
  const site = siteFor(world, draggingId, hover);
  return site
    ? acceptChecks(world, draggingId, hover, site)
    : { ready: () => false, admits: () => false };
}

/** Commits the drop `preview` describes, as a release over `targetId` would. */
export function commitDrop(
  store: Store,
  targetId: NodeId,
  preview: HostPreview,
  registry?: Registry,
  sourceWrapperId?: NodeId,
): void {
  const world = createDropWorld(store, registry, preview.split?.config);
  const plan = planOf(store, targetId, preview, registry, sourceWrapperId);
  const hover = hoverFor(targetId, preview);
  const applied = applyDrop(world, plan, checksAt(world, plan.draggingId, hover));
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
  const plan = planOf(store, targetId, preview, registry, sourceWrapperId);
  const world = createDropWorld(store, registry, preview.split?.config);
  const hover = hoverFor(targetId, preview);
  const trial = runTrial(store, () =>
    applyDrop(world, plan, checksAt(world, plan.draggingId, hover)),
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
