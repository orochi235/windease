import type { PreviewOutcome } from '../layout-tree.js';
import type { LayoutPreview, StrategyRegistry } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { runTrial } from '../store/trial.js';
import { trace } from '../trace.js';
import { DropTrials } from './DragEngine/accept/outcomes.js';
import { structuralTarget } from './DragEngine/accept/site.js';
import { applyDrop, type DropApplyWorld } from './DragEngine/commit/apply.js';
import { createIdMaker, planDrop } from './DragEngine/commit/plan.js';
import type { DropCandidate, DropWorld } from './DragEngine/types.js';

/**
 * A drop world over `store` with no drag behind it: no drop targets and no
 * host owning a parent's order, so a drop is written to the store as is.
 */
export function createDropWorld(
  store: Store,
  registry?: StrategyRegistry,
  newSplitConfig?: Record<string, unknown>,
  trials: DropTrials = new DropTrials(store),
): DropWorld & DropApplyWorld {
  return {
    orderControlFor: () => undefined,
    rejectTraces: new Set(),
    store,
    getStrategy: registry && ((id: string) => registry.get(id)),
    dropTargets: new Map(),
    orderControls: new Map(),
    newStackConfig: undefined,
    ...(newSplitConfig ? { newSplitConfig } : {}),
    readTearSize: () => undefined,
    trials,
  };
}

/** The hover a drag controller reports for the drop `preview` describes over `targetId`. */
export function hoverFor(targetId: NodeId, preview: LayoutPreview): DropCandidate {
  const { split, cell, insertIndex } = preview;
  const intent = split
    ? ({ kind: 'split', ontoId: split.ontoId, edge: split.edge, axis: split.axis } as const)
    : cell
      ? ({ kind: 'cell', cell } as const)
      : undefined;
  return {
    targetId,
    ...(insertIndex !== undefined && !split ? { insertIndex, asked: insertIndex } : {}),
    ...(intent ? { intent } : {}),
  };
}

/**
 * Try the drop a hand-set `preview` names over `parentId`, as a release there
 * would commit it, and return the tree it leaves for `parentId` to lay out.
 * The consumer is asking to see this drop, so no accept policy is asked; a
 * drop the store refuses previews nothing. A new split takes
 * `split.wrapperId`, else the first free `split-N`, as the engine's default
 * would. `trials` keeps the trial while the plan and the store's version hold.
 */
export function tryHandPreview(
  store: Store,
  parentId: NodeId,
  preview: LayoutPreview,
  registry: StrategyRegistry,
  trials: DropTrials,
): PreviewOutcome | undefined {
  const draggingId = preview.insertId as NodeId;
  if (!store.getNodeTruth(draggingId)) {
    trace('layout', `preview: ${parentId} hand-set drop of unknown ${draggingId}`);
    return undefined;
  }
  const world = createDropWorld(store, registry, preview.split?.config, trials);
  if (
    preview.split &&
    structuralTarget(world, preview.split.ontoId as NodeId, parentId) === undefined
  )
    return undefined;
  const wrapperId = preview.split?.wrapperId as NodeId | undefined;
  const plan = planDrop(
    world,
    draggingId,
    hoverFor(parentId, preview),
    wrapperId === undefined
      ? {}
      : { makers: { makeSplitId: () => wrapperId, makeStackId: createIdMaker(store, 'stack') } },
  );
  if (!plan) {
    trace('layout', `preview: ${parentId} hand-set drop of ${draggingId} does nothing`);
    return undefined;
  }
  const { outcome } = trials.reuseOrRun(plan, `hand|${parentId}`, () =>
    runTrial(store, () => applyDrop(world, plan, { admits: () => true })),
  );
  if (!outcome.ok || !outcome.result) {
    const why = outcome.ok ? 'refused' : String(outcome.refusal);
    trace('layout', `preview: ${parentId} hand-set drop of ${draggingId} failed: ${why}`);
    return undefined;
  }
  trace('layout', `preview: ${parentId} hand-set ${plan.kind} of ${draggingId} tried`);
  return {
    reader: outcome.reader,
    touched: outcome.touched,
    version: outcome.version,
    targetId: plan.kind === 'split' || plan.kind === 'stack' ? plan.parentId : parentId,
    hoveredId: parentId,
  };
}
