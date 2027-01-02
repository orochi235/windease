import { openRedirect, redirectedTo, sourceSettled } from '../drag-engine/accept/check.js';
import { checkIntent } from '../drag-engine/accept/intent.js';
import { type DropTrial, DropTrials } from '../drag-engine/accept/outcomes.js';
import { sourceFree, structuralTarget, targetOpen } from '../drag-engine/accept/site.js';
import { applyDrop, type DropApplyWorld } from '../drag-engine/commit/apply.js';
import { createIdMaker, type DropPlan, planDrop } from '../drag-engine/commit/plan.js';
import type { DropCandidate, DropWorld } from '../drag-engine/types.js';
import { departureNodes } from '../drop-departure.js';
import {
  focusHost,
  type HeadlessInputs,
  noteHeadlessStrategy,
} from '../focus/strategy-visibility.js';
import type { HostPreview, LayoutStrategy, StrategyRegistry } from '../layout-types.js';
import type { NodeId } from '../node.js';
import type { PreviewOutcome } from '../preview-outcome.js';
import type { Store } from '../store/index.js';
import { recordTrialInput, runTrial } from '../store/trial.js';
import { strategyGetter } from '../strategy-getter.js';
import { trace } from '../trace.js';

export interface HeadlessPreviewRoot {
  readonly id: NodeId;
  readonly strategyId: string;
  readonly strategy: LayoutStrategy<unknown, string, unknown>;
  readonly inputs: HeadlessInputs;
}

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
    getStrategy: strategyGetter(registry),
    suppliedStrategyDraws: registry !== undefined,
    dropTargets: new Map(),
    orderControls: new Map(),
    newStackConfig: undefined,
    ...(newSplitConfig ? { newSplitConfig } : {}),
    readTearSize: () => undefined,
    trials,
  };
}

/** The hover a drag controller reports for the drop `preview` describes over `targetId`. */
export function hoverFor(targetId: NodeId, preview: HostPreview): DropCandidate {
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
 * drop that visibility, a lock or the store refuses previews nothing. A new split takes
 * `split.wrapperId`, else the first free `split-N`, as the engine's default
 * would. `trials` keeps the trial while the plan and the store's version hold.
 */
export function tryHandPreview(
  store: Store,
  parentId: NodeId,
  preview: HostPreview,
  registry: StrategyRegistry,
  trials: DropTrials,
  onTrial?: (trial: DropTrial) => void,
  onPreflight?: (stillCurrent: () => boolean) => void,
  root?: HeadlessPreviewRoot,
): PreviewOutcome | undefined {
  const draggingId = preview.insertId as NodeId;
  if (!store.truth.getNode(draggingId)) {
    trace('layout', `preview: ${parentId} hand-set drop of unknown ${draggingId}`);
    return undefined;
  }
  const world = createDropWorld(store, registry, preview.split?.config, trials);
  const hover = hoverFor(parentId, preview);
  const preflight = () => {
    if (!sourceFree(store, draggingId) || !targetOpen(world, parentId)) {
      trace('layout', `preview: ${parentId} hand-set drop of ${draggingId} is hidden or locked`);
      return false;
    }
    if (hover.intent?.kind !== 'split') return true;
    const target = structuralTarget(world, hover.intent.ontoId as NodeId, parentId);
    return (
      target !== undefined &&
      (target === parentId || targetOpen(world, target)) &&
      checkIntent(world, target, draggingId, hover.intent)
    );
  };
  const planHandDrop = () => {
    const open = preflight();
    onPreflight?.(() => preflight() === open);
    if (!open) return;
    const wrapperId = preview.split?.wrapperId as NodeId | undefined;
    const plan = planDrop(
      world,
      draggingId,
      hover,
      wrapperId === undefined ? {} : { makers: createPreviewWrapperMakers(store, wrapperId) },
    );
    if (!plan) trace('layout', `preview: ${parentId} hand-set drop of ${draggingId} does nothing`);
    return plan;
  };

  const apply = (plan: DropPlan) => {
    const targetId = plan.kind === 'split' || plan.kind === 'stack' ? plan.parentId : plan.targetId;
    const target = store.truth.getNode(targetId);
    const source = store.truth.getNode(draggingId);
    if (!target || !source) return false;
    const outerId = target.membership?.parentId;
    const { replacement } = departureNodes(store.truth, draggingId, targetId);
    const site = {
      targetId,
      targetLifecycle: target.lifecycle,
      sourceLifecycle: source.lifecycle,
      outerId,
      ...(replacement
        ? { promoted: { id: replacement.survivor.id, parent: replacement.group.id } }
        : {}),
    };
    return applyDrop(world, plan, {
      admits: (_, start) => {
        if (!sourceSettled(world, draggingId, site)) return false;
        const redirected = redirectedTo(store, draggingId, site, plan);
        if (redirected === undefined) return true;
        // The trial can change visibility itself. Keep the external host inputs
        // used for that answer, so the check also works after rollback.
        for (const node of store.truth.getAncestors(redirected)) {
          const id = node.id;
          const host = focusHost(store, id);
          const inputs = host?.inputs();
          recordTrialInput(store, () => focusHost(store, id)?.inputs() === inputs);
        }
        const settled = store.truth.getNode(redirected);
        return settled !== undefined && openRedirect(world, settled, start) !== undefined;
      },
    });
  };

  let plan: ReturnType<typeof planDrop>;
  let outcome: DropTrial['outcome'];
  if (root) {
    outcome = runTrial(store, () => {
      const parent = store.truth.getNode(root.id);
      if (parent?.container?.strategyId === root.strategyId)
        noteHeadlessStrategy(store, parent, root.strategy, root.inputs);
      plan = planHandDrop();
      return plan !== undefined && apply(plan);
    });
  } else {
    plan = planHandDrop();
    if (!plan) return;
    const drop = plan;
    const trial = trials.reuseOrRun(drop, `hand|${parentId}`, () =>
      runTrial(store, () => apply(drop)),
    );
    onTrial?.(trial);
    outcome = trial.outcome;
  }
  if (!plan) return;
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

/** Allocate distinct wrappers even when the split has an explicit stack-prefixed ID. */
export function createPreviewWrapperMakers(store: Store, splitId?: NodeId) {
  return {
    makeSplitId: splitId === undefined ? createIdMaker(store, 'split') : () => splitId,
    makeStackId: createIdMaker(store, 'stack'),
  };
}
