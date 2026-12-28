import { isWithin } from '../../../focus/successor.js';
import { layoutContextOf, layoutItem, layoutRow } from '../../../layout-node-adapter.js';
import type { ContainerCap, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import { wrapperSlotNaturalSize } from '../../../split-fit.js';
import type { Store } from '../../../store/index.js';
import { askPolicy } from '../../../store/transaction.js';
import { runTrial } from '../../../store/trial.js';
import type { TruthView } from '../../../store/view.js';
import { holdMeasured } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { acceptsConfigAdmits } from '../../acceptsConfig.js';
import { traceReject } from '../../reject-trace.js';
import { applyDrop, type DropApplyWorld, type DropChecks } from '../commit/apply.js';
import type { DropPlan } from '../commit/plan.js';
import { dropStrategyAt } from '../tree.js';
import type { AcceptItem, AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { cappedCount, type DropSite, promotedMeasurement, siteFor } from './site.js';

type PolicyWorld = Pick<DropWorld, 'store' | 'getStrategy' | 'naturalSizeOf' | 'readCollapseDrag'> &
  Partial<Pick<DropWorld, 'rejectTraces'>>;

/** The checks a committed drop runs: `ready` before it writes, `admits` on what it wrote. */
export function acceptChecks(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
): Required<DropChecks> {
  let site: DropSite | undefined;
  let measured = world;
  return {
    ready: () => {
      site = siteFor(world, draggingId, drop);
      if (site) measured = { ...world, naturalSizeOf: measuredBefore(world, draggingId, site) };
      return site !== undefined;
    },
    admits: (kind) => site !== undefined && admitsOutcome(measured, draggingId, drop, site, kind),
  };
}

/** The world's measurements, held for the panes whose container a drop at `site` can prune. */
export function measuredBefore(
  { store, naturalSizeOf }: PolicyWorld,
  draggingId: NodeId,
  {
    sourceParentId,
    promoted,
  }: Pick<DropSite, 'promoted'> & { sourceParentId?: NodeId | undefined },
) {
  return holdMeasured(
    store,
    [
      ...(sourceParentId === undefined ? [] : [{ parent: sourceParentId, id: draggingId }]),
      ...(promoted ? [promoted] : []),
    ],
    naturalSizeOf,
  );
}

export function applyWorldOf(world: DropWorld): DropApplyWorld {
  return { ...world, orderControlFor: (id) => world.orderControls.get(id) };
}

/** Ask the target's policies, and the hovered ancestor's, about the tree the drop left. */
export function admitsOutcome(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
  site: DropSite,
  kind: DropPlan['kind'],
): boolean {
  const { store } = world;
  const { targetId, hoveredId } = site;
  const container = store.truth.getNode(targetId)?.container;
  const tear = drop.tear === true;
  const redirectedVerdict =
    hoveredId === targetId
      ? undefined
      : () => {
          const current = store.truth.getNode(hoveredId)?.container;
          const hovered = current ?? site.originalHover?.container;
          if (!hovered) return false;
          const options = strategyOptions(hovered.config);
          let items: AcceptItem[] | undefined;
          const prospective = () => (items ??= itemsIn(world, hoveredId, draggingId, site, tear));
          if (
            !acceptsConfigAdmits({
              traced: world.rejectTraces,
              targetId: hoveredId,
              draggingId,
              sourceKind: site.sourceKind,
              accepts: options.accepts,
              withinParent: site.sourceParentId === hoveredId,
              countBefore: site.hoveredCount,
              prospectiveCount: () => prospective().length,
              tear,
            })
          )
            return false;
          const policy = current
            ? world.dropTargets.get(hoveredId)?.acceptPolicy
            : site.originalHover?.policy;
          return (
            policy &&
            policyVerdict(store, policy, hoveredId, {
              items: prospective(),
              options,
              sourceId: draggingId,
            })
          );
        };
  return admitsTarget(
    world,
    draggingId,
    targetId,
    container,
    site,
    container ? world.dropTargets.get(targetId)?.acceptPolicy : site.originalPolicy,
    drop,
    kind,
    redirectedVerdict,
  );
}

/** What a keyboard move is tried and committed in. */
export type MoveWorld = PolicyWorld & Pick<DropApplyWorld, 'orderControlFor'>;

/** Where `source` sits in `view` once moved out of `from`, or undefined if it never left. */
export function settledSlot(
  view: TruthView,
  source: NodeId,
  from: NodeId | undefined,
  target: NodeId,
): number | undefined {
  const parent = view.getNode(source)?.membership?.parentId;
  if (parent === undefined || (parent === from && from !== target)) return undefined;
  return view.getNode(parent)?.container?.childOrder.indexOf(source);
}

/** The insert a keyboard move of `source` to `index` in `parent` makes. A pane carrying focus
 *  is selected in the stack it joins, so focus stays on a pane that shows. */
export function movePlan(store: Store, source: NodeId, parent: NodeId, index: number): DropPlan {
  const { focusedId } = store.truth;
  const withinParent = store.truth.getNode(source)?.membership?.parentId === parent;
  return {
    kind: 'insert',
    draggingId: source,
    targetId: parent,
    index,
    clearCell: withinParent,
    select: !withinParent && focusedId !== null && isWithin(store.truth, focusedId, source),
  };
}

/**
 * The slot a keyboard move of `source` to `at` in `parent` settles in, tried
 * on the tree the move would leave. Undefined when the destination's policies
 * refuse that tree.
 */
export function checkReparentPolicy(
  world: MoveWorld,
  source: NodeId,
  parent: NodeId,
  at: number,
  acceptPolicy: AcceptPolicy | undefined,
): number | undefined {
  const { store } = world;
  if (!store.truth.getNode(parent)?.container) return undefined;
  const from = store.truth.getNode(source)?.membership?.parentId;
  const outcome = runTrial(store, () =>
    applyDrop(
      { ...world, newStackConfig: undefined },
      movePlan(store, source, parent, at),
      reparentChecks(world, source, parent, acceptPolicy),
    ),
  );
  return outcome.ok && outcome.result
    ? settledSlot(outcome.reader, source, from, parent)
    : undefined;
}

/** The checks a keyboard move of `source` into `parent` commits behind. */
export function reparentChecks(
  world: PolicyWorld,
  source: NodeId,
  parent: NodeId,
  acceptPolicy: AcceptPolicy | undefined,
): { admits: () => boolean } {
  const { store } = world;
  const moving = store.truth.getNode(source);
  const sourceParentId = moving?.membership?.parentId;
  const sourceKind = moving?.kind;
  const target = store.truth.getNode(parent);
  const targetCount = cappedCount(store, target);
  const originalTarget = target?.container;
  const originalStrategy = dropStrategyAt(world, target);
  const promoted = promotedMeasurement(store, source, parent);
  const measured = {
    ...world,
    naturalSizeOf: measuredBefore(world, source, {
      sourceParentId,
      ...(promoted ? { promoted } : {}),
    }),
  };
  return {
    admits: () => {
      const container = store.truth.getNode(parent)?.container;
      if (!originalTarget || sourceParentId === undefined) return false;
      return admitsTarget(
        measured,
        source,
        parent,
        container,
        {
          targetId: parent,
          hoveredId: parent,
          sourceParentId,
          sourceKind,
          targetCount,
          hoveredCount: targetCount,
          originalTarget,
          originalPolicy: acceptPolicy,
          originalStrategy,
          ...(promoted ? { promoted } : {}),
          withinParent: sourceParentId === parent,
          structural: false,
        },
        acceptPolicy,
        { targetId: parent },
        'insert',
      );
    },
  };
}

/** The target's visible children as the drop left them, measured where each was mounted. */
function itemsIn(
  world: PolicyWorld,
  parentId: NodeId,
  draggingId: NodeId,
  site: Pick<DropSite, 'sourceParentId' | 'promoted' | 'incumbent'>,
  tear: boolean,
): AcceptItem[] {
  const { store } = world;
  const parent = store.truth.getNode(parentId);
  const incumbent = site.incumbent?.membership?.parentId === parentId ? site.incumbent : undefined;
  const wrapper = incumbent && store.truth.getParent(incumbent.id);
  const measure = (id: NodeId) => {
    const arriving = id === draggingId;
    const promoted = site.promoted?.id === id ? site.promoted : undefined;
    return (
      world.naturalSizeOf?.(arriving ? site.sourceParentId : parentId, id) ??
      (promoted && world.naturalSizeOf?.(promoted.parent, id)) ??
      (incumbent && wrapper?.id === id
        ? wrapperSlotNaturalSize(
            store,
            wrapper,
            incumbent,
            world.naturalSizeOf?.(parentId, incumbent.id),
          )
        : undefined)
    );
  };
  if (!parent) {
    const { promoted } = site;
    if (promoted?.parent !== parentId || !promoted.admission) return [];
    const child = store.truth.getNode(promoted.id);
    if (!child?.membership) return [];
    const { host, placement, hints } = promoted.admission;
    const { hints: _promotedHints, ...survivor } = child;
    return [
      layoutItem(
        store.truth,
        {
          ...survivor,
          ...(hints ? { hints } : {}),
          membership: { ...child.membership, parentId, placement },
        },
        {
          ...host,
          natural: measure,
          drag: world.readCollapseDrag ? (world.readCollapseDrag() ?? undefined) : host.drag,
        },
        { parentId },
      ),
    ] as AcceptItem[];
  }
  const host = layoutContextOf(store, parent);
  const { items } = layoutRow(
    store.truth,
    parentId,
    {
      ...host,
      natural: measure,
      drag: world.readCollapseDrag ? (world.readCollapseDrag() ?? undefined) : host.drag,
      // The dragged pane is the one asked about, whatever the host goes on to draw.
      includeChild: (child) => child.id === draggingId || host.includeChild?.(child) !== false,
    },
    { withoutNatural: tear ? draggingId : undefined },
  );
  return items as AcceptItem[];
}

function admitsTarget(
  world: PolicyWorld,
  draggingId: NodeId,
  targetId: NodeId,
  current: ContainerCap | undefined,
  site: DropSite,
  acceptPolicy: AcceptPolicy | undefined,
  drop: DropCandidate,
  kind: DropPlan['kind'],
  redirectedVerdict?: () => boolean | undefined,
): boolean {
  const { store } = world;
  // Coordinate writes need their destination. Inserts can promote their arrival.
  if (!current && (kind === 'tear' || kind === 'cell')) {
    traceReject(world.rejectTraces, targetId, 'the drop dissolves its destination');
    return false;
  }
  const container = current ?? site.originalTarget;
  const { withinParent, structural } = site;
  const options = strategyOptions(container.config);
  const tear = drop.tear === true;
  // Build the child list at most once, only when a policy needs it.
  let items: AcceptItem[] | undefined;
  const prospective = (): AcceptItem[] =>
    (items ??= itemsIn(world, targetId, draggingId, site, tear));

  if (
    !acceptsConfigAdmits({
      traced: world.rejectTraces,
      targetId,
      draggingId,
      sourceKind: site.sourceKind,
      accepts: options.accepts,
      withinParent,
      countBefore: site.targetCount,
      prospectiveCount: () => prospective().length,
      tear,
    })
  ) {
    return false;
  }
  const hovered = redirectedVerdict?.();
  const verdict =
    hovered === false || !acceptPolicy
      ? undefined
      : policyVerdict(store, acceptPolicy, targetId, {
          items: prospective(),
          options,
          sourceId: draggingId,
        });
  if (hovered === false || verdict === false) {
    traceReject(world.rejectTraces, targetId, 'acceptPolicy said no');
    return false;
  }
  const override = verdict === true;
  const target = store.truth.getNode(targetId);
  const strategy = target ? dropStrategyAt(world, target) : site.originalStrategy;
  if (
    !override &&
    (!withinParent ||
      drop.intent?.kind === 'cell' ||
      drop.intent?.kind === 'stack' ||
      drop.intent === undefined ||
      drop.intent.kind === 'insert' ||
      drop.asked !== undefined ||
      structural) &&
    strategy?.canAccept
  ) {
    const items = prospective();
    if (
      !strategy.canAccept(items, options, {
        state: container.state,
        sourceId: draggingId,
        reorder: withinParent,
      })
    ) {
      traceReject(
        world.rejectTraces,
        targetId,
        `strategy ${strategy.name}.canAccept said no for ${items.length} items`,
      );
      return false;
    }
  }
  if (override && strategy?.canAccept) {
    trace('dnd', `checkAccept ${targetId}: acceptPolicy overrode ${strategy.name}.canAccept`);
  }

  return true;
}

function policyVerdict(
  store: Store,
  policy: AcceptPolicy,
  targetId: NodeId,
  context: Parameters<AcceptPolicy>[0],
): boolean | undefined {
  try {
    return askPolicy(
      store,
      () => policy({ ...context, items: context.items.slice() }),
      () => undefined,
    );
  } catch (err) {
    trace('dnd', `checkAccept ${targetId}: acceptPolicy threw, deferring: ${err}`);
    return undefined;
  }
}
