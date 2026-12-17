import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import { type DropPlan, planDrop } from '../dnd/DragEngine/commit/plan.js';
import { createDropWorld, hoverFor } from '../dnd/hand-preview.js';
import type { LayoutPreview, LayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { runTrial } from '../store/trial.js';

type Registry = ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;

/**
 * The plan a drag controller makes for the drop `preview` describes over
 * `targetId`. A new split wrapper is `split.wrapperId` (else `split-1`), and a
 * stack wrapping the source is `sourceWrapperId`.
 */
export function planOf(
  store: Store,
  targetId: NodeId,
  preview: LayoutPreview,
  registry?: Registry,
  sourceWrapperId = 'stack-1' as NodeId,
): DropPlan {
  const world = createDropWorld(store, registry, preview.split?.config);
  const plan = planDrop(world, preview.insertId as NodeId, hoverFor(targetId, preview), {
    makers: {
      makeSplitId: () => (preview.split?.wrapperId ?? 'split-1') as NodeId,
      makeStackId: () => sourceWrapperId,
    },
  });
  if (!plan) throw new Error(`no drop of ${preview.insertId} into ${targetId}`);
  return plan;
}

/** Commits the drop `preview` describes, as a release over `targetId` would. */
export function commitDrop(
  store: Store,
  targetId: NodeId,
  preview: LayoutPreview,
  registry?: Registry,
): void {
  const world = createDropWorld(store, registry, preview.split?.config);
  applyDrop(world, planOf(store, targetId, preview, registry), { admits: () => true });
}

/**
 * `preview` carrying the outcome of a trial of the drop it describes, as a
 * drag controller hands it to the hosts on the destination side. Throws when
 * the store refuses the drop.
 */
export function withDropOutcome(
  store: Store,
  targetId: NodeId,
  preview: LayoutPreview,
  registry?: Registry,
  sourceWrapperId?: NodeId,
): LayoutPreview {
  const plan = planOf(store, targetId, preview, registry, sourceWrapperId);
  const world = createDropWorld(store, registry, preview.split?.config);
  const trial = runTrial(store, () => applyDrop(world, plan, { admits: () => true }));
  if (!trial.ok) throw trial.refusal;
  if (!trial.result) throw new Error(`the drop of ${plan.draggingId} is refused`);
  const { reader, touched, version } = trial;
  const landedIn = plan.kind === 'split' ? plan.parentId : targetId;
  return {
    ...preview,
    outcome: { reader, touched, version, targetId: landedIn, hoveredId: targetId },
  };
}
