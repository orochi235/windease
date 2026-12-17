import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import type { DropPlan } from '../dnd/DragEngine/commit/plan.js';
import { orderIndexOfSeam } from '../dnd/seamIndex.js';
import { splitDropWrap } from '../dnd/structuralDrop.js';
import type { LayoutPreview, LayoutStrategy } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { runTrial } from '../store/trial.js';

type Registry = ReadonlyMap<string, LayoutStrategy<unknown, string, unknown>>;

/** The plan a drag controller makes for the drop `preview` describes over `targetId`. */
export function planOf(
  store: Store,
  targetId: NodeId,
  preview: LayoutPreview,
  sourceWrapperId = 'stack-1' as NodeId,
): DropPlan {
  const draggingId = preview.insertId as NodeId;
  const { split, cell, insertIndex } = preview;
  if (split) {
    const ontoId = split.ontoId as NodeId;
    const parentId = store.getNodeTruth(ontoId)!.membership!.parentId;
    const wrap = splitDropWrap(
      store.getNodeTruth(parentId)?.container?.config,
      store.getNodeTruth(draggingId)?.container?.strategyId,
    );
    return {
      kind: 'split',
      draggingId,
      ontoId,
      parentId,
      axis: split.axis,
      edge: split.edge,
      wrapperId: (split.wrapperId ?? 'split-1') as NodeId,
      ...(wrap ? { sourceWrapperId } : {}),
      ...(split.config ? { config: split.config } : {}),
    };
  }
  if (cell) return { kind: 'cell', draggingId, targetId, cell };
  return {
    kind: 'insert',
    draggingId,
    targetId,
    index:
      insertIndex === undefined
        ? undefined
        : orderIndexOfSeam(store, targetId, draggingId, insertIndex),
    clearCell: true,
  };
}

function worldOf(store: Store, registry?: Registry) {
  return {
    store,
    getStrategy: (id: string) => registry?.get(id),
    newStackConfig: undefined,
    orderControlFor: () => undefined,
  };
}

/** Commits the drop `preview` describes, as a release over `targetId` would. */
export function commitDrop(
  store: Store,
  targetId: NodeId,
  preview: LayoutPreview,
  registry?: Registry,
): void {
  applyDrop(worldOf(store, registry), planOf(store, targetId, preview), { admits: () => true });
}

/**
 * `preview` carrying the outcome of a trial of the drop it describes, as a
 * drag controller hands it to the hosts on the destination side.
 */
export function withDropOutcome(
  store: Store,
  targetId: NodeId,
  preview: LayoutPreview,
  registry?: Registry,
  sourceWrapperId?: NodeId,
): LayoutPreview {
  const plan = planOf(store, targetId, preview, sourceWrapperId);
  const world = worldOf(store, registry);
  const trial = runTrial(store, () => applyDrop(world, plan, { admits: () => true }));
  if (!trial.ok || !trial.result) throw new Error(`the drop of ${plan.draggingId} is refused`);
  const { reader, touched, version } = trial;
  const landedIn = plan.kind === 'split' ? plan.parentId : targetId;
  return {
    ...preview,
    outcome: { reader, touched, version, targetId: landedIn, hoveredId: targetId },
  };
}
